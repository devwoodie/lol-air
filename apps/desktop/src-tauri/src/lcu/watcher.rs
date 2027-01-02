//! 연결 감시: 2초마다 클라이언트를 찾아 상태를 갱신하고, 바뀌면 `lcu://status` 로 알린다.

use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::RwLock;
use tokio::task::JoinHandle;
use tokio::time::MissedTickBehavior;

use super::api;
use super::client::LcuClient;
use super::credentials::Credentials;
use super::discovery::Discovery;
use super::status::{ConnectionStatus, next_status};
use super::websocket::forward_events;

pub const STATUS_EVENT: &str = "lcu://status";
const POLL_INTERVAL: Duration = Duration::from_secs(2);

/// Tauri 가 관리하는 LCU 상태
#[derive(Default)]
pub struct LcuState {
    inner: RwLock<Inner>,
}

#[derive(Default)]
struct Inner {
    status: ConnectionStatus,
    client: Option<LcuClient>,
    events: Option<JoinHandle<()>>,
}

impl LcuState {
    pub async fn status(&self) -> ConnectionStatus {
        self.inner.read().await.status
    }

    pub async fn client(&self) -> Option<LcuClient> {
        self.inner.read().await.client.clone()
    }

    /// 감시 한 번. 이미 같은 접속 정보로 연결돼 있으면 다시 확인하지 않는다.
    async fn refresh(&self, app: &AppHandle, found: Option<Credentials>) {
        let (current, existing) = {
            let inner = self.inner.read().await;
            (inner.status, inner.client.clone())
        };
        let same_connection = current == ConnectionStatus::Connected
            && existing.as_ref().map(LcuClient::credentials) == found.as_ref();
        let client = if same_connection {
            existing
        } else {
            match found {
                Some(credentials) => connect_when_ready(&credentials).await,
                None => None,
            }
        };
        let next = next_status(current, client.is_some());

        let mut inner = self.inner.write().await;
        let keep_events = same_connection
            && inner
                .events
                .as_ref()
                .is_some_and(|task| !task.is_finished());
        if !keep_events {
            if let Some(task) = inner.events.take() {
                task.abort();
            }
            inner.events = client
                .as_ref()
                .map(|client| spawn_events(app.clone(), client.credentials().clone()));
        }
        inner.client = client;
        inner.status = next;
        drop(inner);

        if next != current {
            let _ = app.emit(STATUS_EVENT, next);
            // 이벤트 작업이 중간에 멈춰도 설정이 잠긴 채 남지 않게
            if next != ConnectionStatus::Connected {
                crate::settings::lock::unlock(app).await;
            }
            // 트레이 메뉴 첫 줄·툴팁
            tauri::async_runtime::spawn(crate::tray::refresh(app.clone()));
        }
    }
}

/// 웹소켓 이벤트 전달 작업. 끊기면 다음 감시 때 다시 띄운다.
fn spawn_events(app: AppHandle, credentials: Credentials) -> JoinHandle<()> {
    tokio::spawn(async move {
        let _ = forward_events(app, credentials).await;
    })
}

/// 클라이언트가 막 켜져 아직 준비가 안 됐으면 None (다음 감시 때 다시 시도)
async fn connect_when_ready(credentials: &Credentials) -> Option<LcuClient> {
    let client = LcuClient::connect(credentials).ok()?;
    api::is_ready(&client).await.then_some(client)
}

/// 앱이 켜져 있는 동안 계속 돈다.
pub async fn watch(app: AppHandle) {
    let mut ticker = tokio::time::interval(POLL_INTERVAL);
    ticker.set_missed_tick_behavior(MissedTickBehavior::Delay);
    let mut discovery = Discovery::default();
    loop {
        ticker.tick().await;
        let (returned, found) = tokio::task::spawn_blocking(move || {
            let found = discovery.find();
            (discovery, found)
        })
        .await
        .unwrap_or_else(|_| (Discovery::default(), None));
        discovery = returned;
        app.state::<LcuState>().refresh(&app, found).await;
    }
}
