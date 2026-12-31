//! 챔피언 선택 상태와 처리: 세션 이벤트 → 추천 룬 받기 → (자동) 적용 → 화면에 알림.

use std::collections::HashMap;
use std::sync::Arc;

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::RwLock;

use crate::lcu::client::LcuClient;
use crate::lcu::events::LcuEvent;
use crate::lcu::watcher::LcuState;
use crate::settings::store::SettingsState;

use super::apply::{RuneError, apply_page};
use super::assets::{AssetInfo, parse_asset_map, parse_champion_names};
use super::auto_apply::should_auto_apply;
use super::champ_select::{MyPick, parse_my_pick};
use super::pages::page_name;
use super::recommended::{RecommendedPage, parse_recommended};
use super::view::{ChampSelectView, build_recommendations, needs_refresh};

pub const CHAMP_SELECT_CHANGED_EVENT: &str = "champselect://changed";
pub const RUNES_APPLIED_EVENT: &str = "runes://applied";

const PERKS_PATH: &str = "/lol-game-data/assets/v1/perks.json";
const PERK_STYLES_PATH: &str = "/lol-game-data/assets/v1/perkstyles.json";
const CHAMPIONS_PATH: &str = "/lol-game-data/assets/v1/champion-summary.json";
/// 소환사의 협곡
const SUMMONERS_RIFT_MAP_ID: i64 = 11;

/// 룬·챔피언 이름 (한 번 받아 둔다)
struct GameData {
    perks: HashMap<i64, AssetInfo>,
    styles: HashMap<i64, AssetInfo>,
    champions: HashMap<i64, String>,
}

#[derive(Default)]
struct Inner {
    view: ChampSelectView,
    pages: Vec<RecommendedPage>,
    /// 이번 챔피언 선택에서 자동 적용한 챔피언
    auto_applied_for: Option<i64>,
    game_data: Option<Arc<GameData>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunesAppliedEvent {
    pub page_name: String,
    pub ok: bool,
    pub error: Option<RuneError>,
}

#[derive(Default)]
pub struct RunesState {
    inner: RwLock<Inner>,
}

fn recommended_path(champion_id: i64, position: Option<&str>) -> String {
    // 포지션을 모르면 "none" (확인 필요)
    format!(
        "/lol-perks/v1/recommended-pages/champion/{champion_id}/position/{}/map/{SUMMONERS_RIFT_MAP_ID}",
        position.unwrap_or("none")
    )
}

impl RunesState {
    pub async fn view(&self) -> ChampSelectView {
        self.inner.read().await.view.clone()
    }

    async fn emit_view(&self, app: &AppHandle) {
        let _ = app.emit(CHAMP_SELECT_CHANGED_EVENT, self.view().await);
    }

    /// 챔피언 선택이 끝남
    pub async fn reset(&self, app: &AppHandle) {
        let was_active = {
            let mut inner = self.inner.write().await;
            let was_active = inner.view.active;
            inner.view = ChampSelectView::default();
            inner.pages.clear();
            inner.auto_applied_for = None;
            was_active
        };
        if was_active {
            self.emit_view(app).await;
        }
    }

    async fn game_data(&self, client: &LcuClient) -> Option<Arc<GameData>> {
        if let Some(data) = self.inner.read().await.game_data.clone() {
            return Some(data);
        }
        let perks = client.get_json(PERKS_PATH).await.ok()?;
        let styles = client.get_json(PERK_STYLES_PATH).await.ok()?;
        let champions = client.get_json(CHAMPIONS_PATH).await.ok()?;
        let data = Arc::new(GameData {
            perks: parse_asset_map(&perks),
            styles: parse_asset_map(&styles),
            champions: parse_champion_names(&champions),
        });
        self.inner.write().await.game_data = Some(data.clone());
        Some(data)
    }

    /// 세션이 바뀜: 챔피언·포지션이 바뀌었을 때만 추천을 다시 받는다.
    async fn update_pick(&self, app: &AppHandle, client: &LcuClient, pick: MyPick) {
        let refresh = needs_refresh(&self.inner.read().await.view, &pick);
        if refresh {
            let data = self.game_data(client).await;
            let pages = match pick.champion_id {
                Some(id) => client
                    .get_json(&recommended_path(id, pick.position.as_deref()))
                    .await
                    .map(|value| parse_recommended(&value))
                    .unwrap_or_default(),
                None => Vec::new(),
            };
            let empty = HashMap::new();
            let (perks, styles) = data
                .as_deref()
                .map_or((&empty, &empty), |d| (&d.perks, &d.styles));
            let recommendations = build_recommendations(&pages, perks, styles);
            let champion_name = pick.champion_id.map(|id| {
                data.as_deref()
                    .and_then(|d| d.champions.get(&id).cloned())
                    .unwrap_or_else(|| id.to_string())
            });
            let mut inner = self.inner.write().await;
            inner.view = ChampSelectView {
                active: true,
                champion_id: pick.champion_id,
                champion_name,
                position: pick.position.clone(),
                locked: pick.locked,
                recommendations,
                applied_index: None,
                error: None,
            };
            inner.pages = pages;
        } else {
            let mut inner = self.inner.write().await;
            if inner.view.locked == pick.locked {
                return;
            }
            inner.view.locked = pick.locked;
        }
        self.emit_view(app).await;
        self.auto_apply(app, client, &pick).await;
    }

    async fn auto_apply(&self, app: &AppHandle, client: &LcuClient, pick: &MyPick) {
        let enabled = app
            .state::<SettingsState>()
            .get()
            .await
            .rune_auto_apply
            .enabled;
        let applied_for = self.inner.read().await.auto_applied_for;
        if !should_auto_apply(enabled, pick.champion_id, pick.locked, applied_for) {
            return;
        }
        // 실패해도 같은 챔피언에 다시 자동 적용하지 않는다(사용자가 직접 고를 수 있다)
        self.inner.write().await.auto_applied_for = pick.champion_id;
        let _ = self.apply(app, client, 0).await;
    }

    /// 추천 index 를 우리 페이지에 쓴다.
    pub async fn apply(
        &self,
        app: &AppHandle,
        client: &LcuClient,
        index: usize,
    ) -> Result<String, RuneError> {
        let (page, champion_name) = {
            let inner = self.inner.read().await;
            if !inner.view.active {
                return Err(RuneError::NotInChampSelect);
            }
            (
                inner.pages.get(index).cloned(),
                inner.view.champion_name.clone(),
            )
        };
        let (Some(page), Some(champion_name)) = (page, champion_name) else {
            return Err(RuneError::InvalidPerks);
        };
        let name = page_name(&champion_name);
        let result = apply_page(client, &name, &page).await.map(|_| name.clone());

        {
            let mut inner = self.inner.write().await;
            match &result {
                Ok(_) => {
                    inner.view.applied_index = Some(index);
                    inner.view.error = None;
                }
                Err(error) => inner.view.error = Some(error.clone()),
            }
        }
        self.emit_view(app).await;
        let _ = app.emit(
            RUNES_APPLIED_EVENT,
            RunesAppliedEvent {
                page_name: name,
                ok: result.is_ok(),
                error: result.as_ref().err().cloned(),
            },
        );
        result
    }
}

/// 웹소켓 `/lol-champ-select/v1/session` 이벤트
pub async fn handle_session_event(app: &AppHandle, event: &LcuEvent) {
    let state = app.state::<RunesState>();
    if event.event_type == "Delete" {
        state.reset(app).await;
        return;
    }
    let Some(pick) = parse_my_pick(&event.data) else {
        return;
    };
    let Some(client) = app.state::<LcuState>().client().await else {
        return;
    };
    state.update_pick(app, &client, pick).await;
}

/// 게임 단계가 챔피언 선택이 아니면 초기화
pub async fn handle_gameflow_phase(app: &AppHandle, phase: &Value) {
    if phase.as_str() != Some("ChampSelect") {
        app.state::<RunesState>().reset(app).await;
    }
}
