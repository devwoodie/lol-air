//! 큐를 돌리기 시작하면 게임이 시작될 때까지 자동 수락·게임 잡힘 알림·룬/스펠 자동 적용을 바꾸지 못하게 한다.
//! 3초를 세는 중에 끄는 것처럼 반만 적용되는 일을 막는다. 상태는 게임 단계(gameflow-phase)만 본다.

use std::sync::atomic::{AtomicBool, Ordering};

use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager};

use crate::lcu::client::LcuClient;
use crate::lcu::events::GAMEFLOW_PHASE_URI;

pub const SETTINGS_LOCK_EVENT: &str = "settings://lock";

/// 매칭 찾는 중 → 수락 창 → 챔피언 선택. 게임이 시작되거나 큐·챔피언 선택이 취소되면 풀린다
const LOCKED_PHASES: [&str; 3] = ["Matchmaking", "ReadyCheck", "ChampSelect"];

pub fn locks_settings(phase: &Value) -> bool {
    phase
        .as_str()
        .is_some_and(|phase| LOCKED_PHASES.contains(&phase))
}

#[derive(Default)]
pub struct SettingsLock(AtomicBool);

impl SettingsLock {
    pub fn is_locked(&self) -> bool {
        self.0.load(Ordering::SeqCst)
    }

    /// 바꾸고, 전과 달라졌는지 돌려준다
    fn set(&self, locked: bool) -> bool {
        self.0.swap(locked, Ordering::SeqCst) != locked
    }
}

async fn set_locked(app: &AppHandle, locked: bool) {
    if app.state::<SettingsLock>().set(locked) {
        let _ = app.emit(SETTINGS_LOCK_EVENT, locked);
        crate::tray::refresh(app.clone()).await;
    }
}

/// 웹소켓 gameflow-phase 이벤트
pub async fn handle_gameflow_phase(app: &AppHandle, phase: &Value) {
    set_locked(app, locks_settings(phase)).await;
}

/// 막 연결됐을 때: 이미 큐를 돌리는 중일 수 있어 지금 단계를 한 번 읽는다
pub async fn load_current_phase(app: &AppHandle, client: &LcuClient) {
    if let Ok(phase) = client.get_json(GAMEFLOW_PHASE_URI).await {
        handle_gameflow_phase(app, &phase).await;
    }
}

/// 롤 연결이 끊기면 푼다 (잠긴 채로 남지 않게)
pub async fn unlock(app: &AppHandle) {
    set_locked(app, false).await;
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn 큐를_돌리면_잠기고_게임이_시작되면_풀린다() {
        for phase in ["Matchmaking", "ReadyCheck", "ChampSelect"] {
            assert!(locks_settings(&json!(phase)), "{phase}");
        }
        for phase in [
            "None",
            "Lobby",
            "GameStart",
            "InProgress",
            "Reconnect",
            "WaitingForStats",
            "EndOfGame",
        ] {
            assert!(!locks_settings(&json!(phase)), "{phase}");
        }
        assert!(!locks_settings(&Value::Null));
    }

    #[test]
    fn 바뀔_때만_알린다() {
        let lock = SettingsLock::default();
        assert!(!lock.is_locked());
        assert!(lock.set(true));
        assert!(!lock.set(true));
        assert!(lock.is_locked());
        assert!(lock.set(false));
    }
}
