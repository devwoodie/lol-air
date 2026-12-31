//! 웹소켓 ready-check 이벤트 처리: 게임 잡힘 알림, 자동 수락 예약, 화면 이벤트.
//! 창이 숨겨져 있어도 동작하도록 백엔드에서 처리한다.

use std::time::{SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_notification::{NotificationExt, PermissionState};

use crate::lcu::events::LcuEvent;
use crate::lcu::watcher::LcuState;
use crate::settings::model::{AUTO_ACCEPT_DELAY, AutoAccept};
use crate::settings::store::SettingsState;

use super::accept::{accept_if_still_pending, after_delay};
use super::ready_check::{
    ReadyCheck, ReadyCheckEvent, ReadyCheckTracker, is_pending, notification_body,
};

pub const READY_CHECK_EVENT: &str = "matchmaking://ready-check";

/// OS 기본 알림음 이름 (확인 필요: 실제 기기에서 소리가 나는지)
#[cfg(target_os = "macos")]
const DEFAULT_SOUND: &str = "NSUserNotificationDefaultSoundName";
#[cfg(not(target_os = "macos"))]
const DEFAULT_SOUND: &str = "Default";

/// 웹소켓 연결 하나에 하나. 같은 수락 창을 한 번만 처리한다.
#[derive(Default)]
pub struct MatchmakingHandler {
    tracker: ReadyCheckTracker,
    auto_accept_at: Option<u64>,
}

impl MatchmakingHandler {
    pub async fn handle(&mut self, app: &AppHandle, event: &LcuEvent) {
        let ready_check = if event.event_type == "Delete" {
            None
        } else {
            ReadyCheck::from_value(&event.data)
        };
        let observation = self.tracker.observe(ready_check.as_ref());

        if observation.found {
            self.auto_accept_at = None;
            let settings = app.state::<SettingsState>().get().await;
            if settings.match_found_notify.enabled {
                notify_match_found(app, settings.auto_accept);
            }
            if settings.auto_accept.enabled {
                self.auto_accept_at = schedule_accept(app).await;
            }
        }

        let pending = ready_check.as_ref().is_some_and(is_pending);
        if !pending {
            self.auto_accept_at = None;
        }
        if observation.changed {
            let payload = ReadyCheckEvent {
                state: ready_check
                    .as_ref()
                    .map_or_else(|| "None".to_owned(), |rc| rc.state.clone()),
                player_response: ready_check
                    .as_ref()
                    .map_or_else(|| "None".to_owned(), |rc| rc.player_response.clone()),
                auto_accept_at: self.auto_accept_at,
            };
            let _ = app.emit(READY_CHECK_EVENT, payload);
        }
    }
}

fn notify_match_found(app: &AppHandle, auto_accept: AutoAccept) {
    let notification = app.notification();
    if notification.permission_state().ok() != Some(PermissionState::Granted) {
        // 데스크톱은 항상 허용이지만, 처음 보낼 때 한 번 확인한다
        let _ = notification.request_permission();
    }
    let _ = notification
        .builder()
        .title("게임을 찾았어요")
        .body(notification_body(auto_accept))
        .sound(DEFAULT_SOUND)
        .show();
}

/// 3초 뒤 자동 수락을 예약하고 예정 시각(유닉스 ms)을 돌려준다.
async fn schedule_accept(app: &AppHandle) -> Option<u64> {
    let client = app.state::<LcuState>().client().await?;
    tokio::spawn(after_delay(AUTO_ACCEPT_DELAY, async move {
        accept_if_still_pending(&client).await
    }));
    Some(now_millis() + AUTO_ACCEPT_DELAY.as_millis() as u64)
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as u64)
}
