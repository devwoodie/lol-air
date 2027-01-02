//! 챔피언 선택 상태와 처리: 세션 이벤트 → 추천 룬 → (자동) 적용 → 스펠 → 화면에 알림.

use std::sync::Arc;

use serde::Serialize;
use serde_json::Value;
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::RwLock;

use crate::game_mode::{GAMEFLOW_SESSION_PATH, GameMap, parse_game_map};
use crate::lcu::client::LcuClient;
use crate::lcu::error::LcuError;
use crate::lcu::events::LcuEvent;
use crate::lcu::watcher::LcuState;
use crate::settings::model::{FlashKey, Settings};
use crate::settings::store::SettingsState;
use crate::spells::{SpellPair, plan_spells, set_my_spells};

use super::apply::{RuneError, apply_page};
use super::auto_apply::should_auto_apply;
use super::champ_select::{MyPick, parse_my_pick};
use super::game_data::GameData;
use super::pages::page_name;
use super::recommended::{RecommendedPage, parse_recommended};
use super::retry::{Attempt, Outcome, RETRY_DELAYS, retry};
use super::styles::RuneStyleView;
use super::view::{ChampSelectView, build_recommendations, build_spells_view, needs_refresh};

pub const CHAMP_SELECT_CHANGED_EVENT: &str = "champselect://changed";
pub const RUNES_APPLIED_EVENT: &str = "runes://applied";

/// 챔피언을 확정하면 자동으로 쓰는 추천 (1번)
const AUTO_APPLY_INDEX: usize = 0;

#[derive(Default)]
struct Inner {
    view: ChampSelectView,
    pages: Vec<RecommendedPage>,
    /// 마지막으로 받은 내 칸 (챔피언·포지션·스펠)
    pick: Option<MyPick>,
    /// 이번 챔피언 선택에서 룬·스펠을 자동으로 맞춘 챔피언
    runes_applied_for: Option<i64>,
    spells_applied_for: Option<i64>,
    game_data: Option<Arc<GameData>>,
    /// 이번 챔피언 선택의 맵 (한 번 받아 둔다, 챔피언 선택이 끝나면 비움)
    map: Option<GameMap>,
    /// 추천을 받을 때마다 늘어나는 번호. 늦게 끝난 재시도가 다른 챔피언의 추천을 덮지 않게 한다
    fetch_id: u64,
    /// 추천을 못 받아 다시 시도하는 중. 이동안 자동 적용을 미룬다
    retrying: bool,
}

impl Inner {
    /// 이 번호의 재시도가 아직 필요하면 지금 내 칸
    fn retry_pick(&self, fetch_id: u64) -> Option<MyPick> {
        (self.retrying && self.fetch_id == fetch_id)
            .then(|| self.pick.clone())
            .flatten()
    }

    /// 룬을 자동 적용할 차례면 적용했다고 표시하고 true. 실패해도 같은 챔피언에 다시 하지 않는다
    fn claim_runes(&mut self, enabled: bool, pick: &MyPick) -> bool {
        let claimed = !self.retrying
            && should_auto_apply(
                enabled,
                pick.champion_id,
                pick.locked,
                self.runes_applied_for,
            );
        if claimed {
            self.runes_applied_for = pick.champion_id;
        }
        claimed && !self.pages.is_empty()
    }

    /// 스펠을 맞출 차례면 맞췄다고 표시하고 바꿀 스펠
    fn claim_spells(&mut self, settings: &Settings, pick: &MyPick) -> Option<SpellPair> {
        // 지금 스펠을 모르면 다음 세션 이벤트에서 다시 본다
        let current = pick.spells?;
        let auto = settings.rune_auto_apply.enabled;
        if auto && self.retrying {
            return None;
        }
        let recommended = self
            .pages
            .get(AUTO_APPLY_INDEX)
            .and_then(|page| page.spells)
            .filter(|_| auto);
        if !should_auto_apply(
            recommended.is_some() || settings.flash_key != FlashKey::Keep,
            pick.champion_id,
            pick.locked,
            self.spells_applied_for,
        ) {
            return None;
        }
        self.spells_applied_for = pick.champion_id;
        plan_spells(current, recommended, settings.flash_key)
    }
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

/// 추천 룬 요청 주소. 포지션을 모르거나 칼바람(포지션 없음)이면 "none" (확인 필요)
fn recommended_path(champion_id: i64, position: Option<&str>, map: GameMap) -> String {
    let position = position.filter(|_| map.has_positions()).unwrap_or("none");
    format!(
        "/lol-perks/v1/recommended-pages/champion/{champion_id}/position/{position}/map/{}",
        map.map_id()
    )
}

async fn fetch_recommended(
    client: &LcuClient,
    pick: &MyPick,
    map: GameMap,
) -> Result<Vec<RecommendedPage>, LcuError> {
    let Some(id) = pick.champion_id else {
        return Ok(Vec::new());
    };
    let path = recommended_path(id, pick.position.as_deref(), map);
    Ok(parse_recommended(&client.get_json(&path).await?))
}

/// 추천을 못 받았을 때 뒤에서 다시 받는다. 받으면 화면을 채우고 미뤄 둔 자동 적용을 한다
async fn retry_recommended(app: AppHandle, fetch_id: u64) {
    let state = app.state::<RunesState>();
    let outcome = retry(&RETRY_DELAYS, || async {
        let Some(pick) = state.inner.read().await.retry_pick(fetch_id) else {
            return Attempt::Obsolete;
        };
        let Some(client) = app.state::<LcuState>().client().await else {
            return Attempt::Failed;
        };
        let map = state.game_map(&client).await;
        match fetch_recommended(&client, &pick, map).await {
            Ok(pages) => Attempt::Done(pages),
            Err(_) => Attempt::Failed,
        }
    })
    .await;
    let pages = match outcome {
        Outcome::Done(pages) => pages,
        Outcome::GaveUp => Vec::new(),
        Outcome::Obsolete => return,
    };
    let Some(client) = app.state::<LcuState>().client().await else {
        return;
    };
    let data = state.game_data(Some(&client)).await.unwrap_or_default();
    let pick = {
        let mut inner = state.inner.write().await;
        // 받는 사이에 챔피언이 바뀌었으면 버린다
        let Some(pick) = inner.retry_pick(fetch_id) else {
            return;
        };
        inner.view.recommendations = build_recommendations(&pages, &data.perks, &data.styles);
        inner.pages = pages;
        inner.retrying = false;
        pick
    };
    state.emit_view(&app).await;
    state.auto_apply_runes(&app, &client, &pick).await;
    state.auto_set_spells(&app, &client, &pick).await;
}

impl RunesState {
    pub async fn view(&self) -> ChampSelectView {
        self.inner.read().await.view.clone()
    }

    async fn emit_view(&self, app: &AppHandle) {
        let _ = app.emit(CHAMP_SELECT_CHANGED_EVENT, self.view().await);
    }

    /// 챔피언 선택이 끝남 (받아 둔 게임 데이터는 남긴다)
    pub async fn reset(&self, app: &AppHandle) {
        let was_active = {
            let mut inner = self.inner.write().await;
            let was_active = inner.view.active;
            let game_data = inner.game_data.take();
            *inner = Inner {
                game_data,
                // 번호는 이어 가야 지난 챔피언 선택의 재시도가 끼어들지 않는다
                fetch_id: inner.fetch_id,
                ..Inner::default()
            };
            was_active
        };
        if was_active {
            self.emit_view(app).await;
        }
    }

    /// 게임 데이터 (한 번 받아 둔다). client 가 없으면 받아 둔 것만.
    pub async fn game_data(&self, client: Option<&LcuClient>) -> Option<Arc<GameData>> {
        if let Some(data) = self.inner.read().await.game_data.clone() {
            return Some(data);
        }
        let data = Arc::new(GameData::load(client?).await?);
        self.inner.write().await.game_data = Some(data.clone());
        Some(data)
    }

    /// 룬 구조 (게임 데이터를 아직 못 받았으면 빈 목록)
    pub async fn style_tree(&self, client: Option<&LcuClient>) -> Vec<RuneStyleView> {
        self.game_data(client)
            .await
            .map(|data| data.style_tree.clone())
            .unwrap_or_default()
    }

    /// 이번 챔피언 선택의 맵. 받아 둔 게 없으면 gameflow session 에서 (못 받으면 협곡, 다음에 다시)
    async fn game_map(&self, client: &LcuClient) -> GameMap {
        if let Some(map) = self.inner.read().await.map {
            return map;
        }
        match client.get_json(GAMEFLOW_SESSION_PATH).await {
            Ok(session) => {
                let map = parse_game_map(&session);
                self.inner.write().await.map = Some(map);
                map
            }
            Err(_) => GameMap::default(),
        }
    }

    /// 세션이 바뀜: 챔피언·포지션이 바뀌었을 때만 추천을 다시 받는다.
    async fn update_pick(&self, app: &AppHandle, client: &LcuClient, pick: MyPick) {
        let data = self.game_data(Some(client)).await.unwrap_or_default();
        let (refresh, unchanged) = {
            let inner = self.inner.read().await;
            (
                needs_refresh(&inner.view, &pick),
                inner.pick.as_ref() == Some(&pick),
            )
        };
        if unchanged {
            return;
        }
        let spells = pick
            .spells
            .map(|pair| build_spells_view(pair, &data.spells));

        let mut failed_fetch = None;
        if refresh {
            let map = self.game_map(client).await;
            let fetched = fetch_recommended(client, &pick, map).await;
            let failed = fetched.is_err();
            let pages = fetched.unwrap_or_default();
            let recommendations = build_recommendations(&pages, &data.perks, &data.styles);
            let mut inner = self.inner.write().await;
            inner.view = ChampSelectView {
                active: true,
                champion_id: pick.champion_id,
                champion_name: pick.champion_id.map(|id| data.champion_name(id)),
                position: pick.position.clone(),
                map,
                locked: pick.locked,
                recommendations,
                spells,
                ..ChampSelectView::default()
            };
            inner.pages = pages;
            inner.pick = Some(pick.clone());
            inner.fetch_id += 1;
            inner.retrying = failed;
            failed_fetch = failed.then_some(inner.fetch_id);
        } else {
            let mut inner = self.inner.write().await;
            inner.view.locked = pick.locked;
            inner.view.spells = spells;
            inner.pick = Some(pick.clone());
        }
        self.emit_view(app).await;
        self.auto_apply_runes(app, client, &pick).await;
        self.auto_set_spells(app, client, &pick).await;
        if let Some(fetch_id) = failed_fetch {
            tauri::async_runtime::spawn(retry_recommended(app.clone(), fetch_id));
        }
    }

    /// 룬: 챔피언 확정 때 추천 1번, 챔피언마다 한 번
    async fn auto_apply_runes(&self, app: &AppHandle, client: &LcuClient, pick: &MyPick) {
        let enabled = app
            .state::<SettingsState>()
            .get()
            .await
            .rune_auto_apply
            .enabled;
        if self.inner.write().await.claim_runes(enabled, pick) {
            let _ = self.apply(app, client, AUTO_APPLY_INDEX).await;
        }
    }

    /// 스펠: 챔피언 확정 때 추천 1번의 스펠로 바꾸고(자동 적용이 켜져 있을 때) 점멸을 설정한 칸에 둔다.
    /// 챔피언마다 한 번이라 그 뒤에 직접 바꾼 스펠은 건드리지 않는다.
    async fn auto_set_spells(&self, app: &AppHandle, client: &LcuClient, pick: &MyPick) {
        let settings = app.state::<SettingsState>().get().await;
        let planned = self.inner.write().await.claim_spells(&settings, pick);
        if let Some(planned) = planned {
            // 바뀐 스펠은 세션 Update 이벤트로 다시 들어와 화면에 반영된다
            let _ = set_my_spells(client, planned).await;
        }
    }

    /// 추천 index 를 우리 페이지("LOL.AIR 챔피언")에 쓴다.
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

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::model::RuneAutoApply;

    fn ahri() -> MyPick {
        MyPick {
            champion_id: Some(103),
            locked: true,
            position: None,
            spells: Some((14, 4)),
        }
    }

    fn page() -> RecommendedPage {
        RecommendedPage {
            primary_style_id: 8100,
            sub_style_id: 8200,
            perk_ids: vec![8112],
            spells: Some((4, 12)),
        }
    }

    fn settings(flash_key: FlashKey) -> Settings {
        Settings {
            rune_auto_apply: RuneAutoApply { enabled: true },
            flash_key,
            ..Settings::default()
        }
    }

    #[test]
    fn 다시_받는_동안은_자동_적용을_미루고_받으면_한_번() {
        let pick = ahri();
        let settings = settings(FlashKey::D);
        let mut inner = Inner {
            pick: Some(pick.clone()),
            fetch_id: 1,
            retrying: true,
            ..Inner::default()
        };
        assert!(!inner.claim_runes(true, &pick));
        assert_eq!(inner.claim_spells(&settings, &pick), None);

        inner.pages = vec![page()];
        inner.retrying = false;
        assert!(inner.claim_runes(true, &pick));
        assert_eq!(inner.claim_spells(&settings, &pick), Some((4, 12)));
        assert!(!inner.claim_runes(true, &pick));
        assert_eq!(inner.claim_spells(&settings, &pick), None);
    }

    #[test]
    fn 끝까지_못_받아도_점멸_위치는_맞춘다() {
        let pick = ahri();
        let mut inner = Inner {
            pick: Some(pick.clone()),
            ..Inner::default()
        };
        assert!(!inner.claim_runes(true, &pick));
        assert_eq!(
            inner.claim_spells(&settings(FlashKey::D), &pick),
            Some((4, 14))
        );
    }

    #[test]
    fn 챔피언이_바뀌거나_선택이_끝나면_재시도를_버린다() {
        let mut inner = Inner {
            pick: Some(ahri()),
            fetch_id: 3,
            retrying: true,
            ..Inner::default()
        };
        assert_eq!(inner.retry_pick(3), Some(ahri()));
        assert_eq!(inner.retry_pick(2), None);
        inner.retrying = false;
        assert_eq!(inner.retry_pick(3), None);
    }

    #[test]
    fn 추천_룬_주소는_맵에_맞게_칼바람은_포지션_없음() {
        assert_eq!(
            recommended_path(103, Some("middle"), GameMap::SummonersRift),
            "/lol-perks/v1/recommended-pages/champion/103/position/middle/map/11"
        );
        assert_eq!(
            recommended_path(103, None, GameMap::SummonersRift),
            "/lol-perks/v1/recommended-pages/champion/103/position/none/map/11"
        );
        assert_eq!(
            recommended_path(103, Some("middle"), GameMap::HowlingAbyss),
            "/lol-perks/v1/recommended-pages/champion/103/position/none/map/12"
        );
    }
}
