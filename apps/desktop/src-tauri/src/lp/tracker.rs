//! 게임 단계에 맞춰 게임 전 랭크를 저장하고, 끝난 뒤 최대 60초 동안 몇 번 다시 확인한다.

use std::time::Duration;

use tauri::{AppHandle, Manager};
use tauri_plugin_notification::NotificationExt;
use tokio::sync::Mutex;

use crate::game_mode::GAMEFLOW_SESSION_PATH;
use crate::lcu::api::fetch_ranked_stats;
use crate::lcu::models::RankedStats;
use crate::lcu::watcher::LcuState;
use crate::settings::store::SettingsState;

use super::change::{RankedQueue, Recheck, ranked_queue, recheck};

/// 게임이 끝난 뒤 다시 확인하는 간격 (합 60초). 랭크가 늦게 갱신될 수 있다
pub const RECHECK_DELAYS_SEC: [u64; 6] = [3, 5, 7, 10, 15, 20];

/// 게임 전에 저장할 단계 (챔피언 선택은 덮어쓰고, 게임 시작은 없을 때만)
const BEFORE_GAME: [&str; 2] = ["ChampSelect", "InProgress"];
/// 게임이 끝났다고 볼 단계 (확인 필요)
const AFTER_GAME: [&str; 3] = ["WaitingForStats", "PreEndOfGame", "EndOfGame"];

#[derive(Debug, Clone)]
struct Snapshot {
    before: RankedStats,
    /// None 이면 큐를 몰라 솔로·자유 둘 다 본다
    queue: Option<RankedQueue>,
}

#[derive(Default)]
pub struct LpTracker {
    snapshot: Mutex<Option<Snapshot>>,
}

/// 단계 변화에 할 일 (순수 함수)
#[derive(Debug, PartialEq, Eq)]
pub enum PhaseAction {
    Save { overwrite: bool },
    Recheck,
    Nothing,
}

pub fn phase_action(phase: &str) -> PhaseAction {
    if BEFORE_GAME.contains(&phase) {
        PhaseAction::Save {
            overwrite: phase == "ChampSelect",
        }
    } else if AFTER_GAME.contains(&phase) {
        PhaseAction::Recheck
    } else {
        PhaseAction::Nothing
    }
}

impl LpTracker {
    async fn save(&self, app: &AppHandle, overwrite: bool) {
        if !overwrite && self.snapshot.lock().await.is_some() {
            return;
        }
        let Some(client) = app.state::<LcuState>().client().await else {
            return;
        };
        // 큐를 못 읽으면 둘 다 비교, 랭크가 아닌 큐면 저장하지 않는다
        let queue = match client.get_json(GAMEFLOW_SESSION_PATH).await {
            Ok(session) => match ranked_queue(&session) {
                Ok(Some(queue)) => Some(queue),
                Ok(None) => {
                    *self.snapshot.lock().await = None;
                    return;
                }
                Err(()) => None,
            },
            Err(_) => None,
        };
        if let Ok(before) = fetch_ranked_stats(&client).await {
            *self.snapshot.lock().await = Some(Snapshot { before, queue });
        }
    }

    async fn take(&self) -> Option<Snapshot> {
        self.snapshot.lock().await.take()
    }
}

/// 웹소켓 gameflow-phase 이벤트
pub async fn handle_gameflow_phase(app: &AppHandle, phase: &serde_json::Value) {
    let Some(phase) = phase.as_str() else {
        return;
    };
    let tracker = app.state::<LpTracker>();
    match phase_action(phase) {
        PhaseAction::Save { overwrite } => tracker.save(app, overwrite).await,
        PhaseAction::Recheck => {
            if let Some(snapshot) = tracker.take().await {
                tauri::async_runtime::spawn(recheck_until_updated(app.clone(), snapshot));
            }
        }
        PhaseAction::Nothing => {}
    }
}

async fn recheck_until_updated(app: AppHandle, snapshot: Snapshot) {
    for delay in RECHECK_DELAYS_SEC {
        tokio::time::sleep(Duration::from_secs(delay)).await;
        let Some(client) = app.state::<LcuState>().client().await else {
            return;
        };
        let Ok(now) = fetch_ranked_stats(&client).await else {
            continue;
        };
        match recheck(&snapshot.before, &now, snapshot.queue) {
            Recheck::Wait => continue,
            Recheck::Done(message) => {
                let enabled = app
                    .state::<SettingsState>()
                    .get()
                    .await
                    .lp_change_notify
                    .enabled;
                if let (true, Some((title, body))) = (enabled, message) {
                    let _ = app.notification().builder().title(title).body(body).show();
                }
                return;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 단계별_할_일() {
        assert_eq!(
            phase_action("ChampSelect"),
            PhaseAction::Save { overwrite: true }
        );
        assert_eq!(
            phase_action("InProgress"),
            PhaseAction::Save { overwrite: false }
        );
        assert_eq!(phase_action("EndOfGame"), PhaseAction::Recheck);
        assert_eq!(phase_action("PreEndOfGame"), PhaseAction::Recheck);
        assert_eq!(phase_action("Lobby"), PhaseAction::Nothing);
    }

    #[test]
    fn 다시_확인은_합쳐서_60초() {
        assert_eq!(RECHECK_DELAYS_SEC.iter().sum::<u64>(), 60);
    }
}
