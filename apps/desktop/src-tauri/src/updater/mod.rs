//! 자동 업데이트: 알아서 확인·내려받고, 설치(재시작)는 사용자가 누를 때. 게임 중 강제 재시작 없음.
//! tauri-plugin-updater 를 얇게 감싼다. 릴리스 빌드이고 공개 키가 있을 때만 켜진다.

pub mod policy;

use std::sync::Arc;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_updater::{Update, UpdaterExt};
use thiserror::Error;
use tokio::sync::Mutex;

use crate::error_body::{ErrorKind, serialize_as_error_body};
use crate::lcu::events::GAMEFLOW_PHASE_URI;
use crate::lcu::watcher::LcuState;

use policy::{is_busy, next_check_delay, should_notify_now, version_label};

pub const UPDATE_CHANGED_EVENT: &str = "updater://changed";

/// 화면에 보내는 상태
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateView {
    /// 업데이트 기능이 켜져 있는지 (개발 빌드·공개 키 없음이면 false)
    pub enabled: bool,
    pub current_version: String,
    /// 내려받아 설치만 남은 새 버전 ("v0.2.0")
    pub ready_version: Option<String>,
    pub checking: bool,
    /// 마지막 확인에서 새 버전이 없었음
    pub up_to_date: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum UpdateError {
    #[error("개발 버전에서는 업데이트하지 않아요")]
    Disabled,
    #[error("받아 둔 업데이트가 없어요")]
    NotReady,
    #[error("게임이 끝난 뒤에 업데이트할게요")]
    InGame,
    #[error("업데이트를 설치하지 못했어요")]
    Failed,
    /// 확인·내려받기 실패 (공개된 릴리스가 없어 latest.json 이 404 인 경우 포함)
    #[error("업데이트를 확인하지 못했어요")]
    CheckFailed,
}

impl ErrorKind for UpdateError {
    fn kind(&self) -> &'static str {
        match self {
            Self::Disabled => "disabled",
            Self::NotReady => "notReady",
            Self::InGame => "inGame",
            Self::Failed => "failed",
            Self::CheckFailed => "checkFailed",
        }
    }
}

serialize_as_error_body!(UpdateError);

struct Ready {
    update: Update,
    bytes: Arc<Vec<u8>>,
}

#[derive(Default)]
struct Inner {
    checking: bool,
    up_to_date: bool,
    ready: Option<Ready>,
    /// 준비됐다는 알림을 아직 못 보냄 (게임 중이라 미룸)
    notify_pending: bool,
}

pub struct UpdateState {
    enabled: bool,
    current_version: String,
    inner: Mutex<Inner>,
}

impl UpdateState {
    pub fn new(enabled: bool, current_version: String) -> Self {
        Self {
            enabled,
            current_version,
            inner: Mutex::new(Inner::default()),
        }
    }

    pub async fn view(&self) -> UpdateView {
        let inner = self.inner.lock().await;
        UpdateView {
            enabled: self.enabled,
            current_version: self.current_version.clone(),
            ready_version: inner
                .ready
                .as_ref()
                .map(|ready| version_label(&ready.update.version)),
            checking: inner.checking,
            up_to_date: inner.up_to_date,
        }
    }
}

async fn emit_view(app: &AppHandle) {
    let view = app.state::<UpdateState>().view().await;
    let _ = app.emit(UPDATE_CHANGED_EVENT, view);
}

/// 지금 게임 단계 (롤에 연결 안 돼 있으면 None)
async fn current_phase(app: &AppHandle) -> Option<String> {
    let client = app.state::<LcuState>().client().await?;
    client
        .get_json(GAMEFLOW_PHASE_URI)
        .await
        .ok()?
        .as_str()
        .map(str::to_owned)
}

fn send_ready_notification(app: &AppHandle, version: &str) {
    let _ = app
        .notification()
        .builder()
        .title("LOL.AIR 업데이트 준비됨")
        .body(format!(
            "{version} · 앱이나 메뉴 막대에서 다시 시작하면 업데이트돼요"
        ))
        .show();
}

/// 확인 → 새 버전이면 내려받기만. 실패는 CheckFailed 로 돌려준다
/// (자동 확인은 이 오류를 무시해 조용히 다음 확인 때 다시, 수동 확인은 화면에 보인다).
/// "새 버전 없음"은 Ok — 실패와 구분된다.
pub async fn check_and_download(app: &AppHandle) -> Result<(), UpdateError> {
    let state = app.state::<UpdateState>();
    if !state.enabled {
        return Ok(());
    }
    {
        let mut inner = state.inner.lock().await;
        if inner.checking || inner.ready.is_some() {
            return Ok(());
        }
        inner.checking = true;
    }
    emit_view(app).await;

    let found = match app.updater() {
        Ok(updater) => updater.check().await,
        Err(error) => Err(error),
    };
    let downloaded = match found {
        Ok(Some(update)) => match update.download(|_, _| {}, || {}).await {
            Ok(bytes) => Ok(Some(Ready {
                update,
                bytes: Arc::new(bytes),
            })),
            Err(error) => Err(error),
        },
        Ok(None) => Ok(None),
        Err(error) => Err(error),
    };

    let outcome = {
        let mut inner = state.inner.lock().await;
        inner.checking = false;
        match downloaded {
            Ok(Some(ready)) => {
                let version = version_label(&ready.update.version);
                inner.ready = Some(ready);
                inner.up_to_date = false;
                inner.notify_pending = true;
                Ok(Some(version))
            }
            Ok(None) => {
                inner.up_to_date = true;
                Ok(None)
            }
            Err(error) => {
                // 이유는 기록만 (공개된 릴리스가 없으면 latest.json 404 등). 공개 주소라 담아도 된다
                eprintln!("업데이트 확인 실패: {error}");
                Err(UpdateError::CheckFailed)
            }
        }
    };
    emit_view(app).await;

    if let Ok(Some(version)) = &outcome {
        crate::tray::show_update_item(app, version);
        notify_if_idle(app, current_phase(app).await.as_deref()).await;
    }
    outcome.map(|_| ())
}

/// 준비 알림이 밀려 있고 지금 바쁘지 않으면 한 번 보낸다
async fn notify_if_idle(app: &AppHandle, phase: Option<&str>) {
    if !should_notify_now(phase) {
        return;
    }
    let state = app.state::<UpdateState>();
    let version = {
        let mut inner = state.inner.lock().await;
        if !inner.notify_pending {
            return;
        }
        inner.notify_pending = false;
        inner
            .ready
            .as_ref()
            .map(|ready| version_label(&ready.update.version))
    };
    if let Some(version) = version {
        send_ready_notification(app, &version);
    }
}

/// 웹소켓 gameflow-phase 이벤트: 게임이 끝나면 미뤄 둔 알림을 보낸다
pub async fn on_gameflow_phase(app: &AppHandle, phase: &serde_json::Value) {
    notify_if_idle(app, phase.as_str()).await;
}

/// 앱 시작 30초 뒤 한 번, 그 뒤 6시간마다
pub fn spawn_checks(app: AppHandle) {
    if !app.state::<UpdateState>().enabled {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let mut first = true;
        loop {
            tokio::time::sleep(next_check_delay(first)).await;
            first = false;
            // 자동 확인 실패는 조용히 (다음 확인 때 다시)
            let _ = check_and_download(&app).await;
        }
    });
}

/// 설치 후 다시 시작. 게임 중이면 force 없이는 InGame (화면이 한 번 더 묻는다)
pub async fn install_and_restart(app: &AppHandle, force: bool) -> Result<(), UpdateError> {
    let state = app.state::<UpdateState>();
    if !state.enabled {
        return Err(UpdateError::Disabled);
    }
    if !force && is_busy(current_phase(app).await.as_deref()) {
        return Err(UpdateError::InGame);
    }
    let (update, bytes) = {
        let inner = state.inner.lock().await;
        let ready = inner.ready.as_ref().ok_or(UpdateError::NotReady)?;
        (ready.update.clone(), ready.bytes.clone())
    };
    update
        .install(bytes.as_slice())
        .map_err(|_| UpdateError::Failed)?;
    app.restart();
}

/// 트레이 "종료": 받아 둔 업데이트가 있고 게임 중이 아니면 설치하고 끝낸다(다음 실행부터 새 버전)
pub async fn install_on_quit(app: &AppHandle) {
    let state = app.state::<UpdateState>();
    let ready = {
        let inner = state.inner.lock().await;
        inner
            .ready
            .as_ref()
            .map(|ready| (ready.update.clone(), ready.bytes.clone()))
    };
    let Some((update, bytes)) = ready else {
        return;
    };
    if is_busy(current_phase(app).await.as_deref()) {
        return;
    }
    // Windows 는 설치 프로그램을 띄우고 이 프로세스를 끝낸다. 종료하는 중이라 다시 켜지 않게
    let _ = update
        .restart_after_install(false)
        .install(bytes.as_slice());
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[tokio::test]
    async fn 처음_상태() {
        let state = UpdateState::new(false, "0.1.0".into());
        assert_eq!(
            serde_json::to_value(state.view().await).unwrap(),
            json!({
                "enabled": false,
                "currentVersion": "0.1.0",
                "readyVersion": null,
                "checking": false,
                "upToDate": false
            })
        );
    }

    #[test]
    fn 오류는_kind_와_문구로() {
        assert_eq!(
            serde_json::to_value(UpdateError::InGame).unwrap(),
            json!({ "kind": "inGame", "message": "게임이 끝난 뒤에 업데이트할게요" })
        );
        assert_eq!(
            serde_json::to_value(UpdateError::CheckFailed).unwrap(),
            json!({ "kind": "checkFailed", "message": "업데이트를 확인하지 못했어요" })
        );
    }
}
