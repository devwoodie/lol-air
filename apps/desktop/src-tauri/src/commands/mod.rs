//! 화면(React)에서 invoke 로 부르는 Tauri 명령.

use tauri::{AppHandle, Emitter, Manager, State};

use crate::autostart::{self, AutostartError, AutostartState};
use crate::champion::details::ChampionDetails;
use crate::champion::items::ItemBuild;
use crate::champion::state::{CDRAGON_CHARACTERS, ChampionError, ChampionState};
use crate::game_mode::GameMap;
use crate::lcu::api;
use crate::lcu::client::LcuClient;
use crate::lcu::error::LcuError;
use crate::lcu::models::{RankedStats, Summoner};
use crate::lcu::status::ConnectionStatus;
use crate::lcu::watcher::LcuState;
use crate::links::LegalPage;
use crate::matches::champion_record::ChampionRecord;
use crate::matches::state::{MatchError, MatchesState};
use crate::matches::view::{Lookups, MatchDetail, MatchSummary};
use crate::patch::{self, GameVersion};
use crate::releases::{
    GITHUB_RELEASES, RELEASES_PAGE, Release, ReleaseNotesError, ReleaseNotesState,
};
use crate::runes::apply::RuneError;
use crate::runes::state::RunesState;
use crate::runes::styles::RuneStyleView;
use crate::runes::view::ChampSelectView;
use crate::search::api::{SearchApi, SearchError};
use crate::search::names::CDRAGON_KO_KR;
use crate::search::state::{SearchState, match_detail, match_page};
use crate::settings::lock::SettingsLock;
use crate::settings::model::{Settings, SettingsError, SettingsPatch};
use crate::settings::store::{SETTINGS_CHANGED_EVENT, SettingsState};
use crate::updater::{self, UpdateError, UpdateState, UpdateView};
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
pub async fn lcu_status(state: State<'_, LcuState>) -> Result<ConnectionStatus, LcuError> {
    Ok(state.status().await)
}

#[tauri::command]
pub async fn get_current_summoner(state: State<'_, LcuState>) -> Result<Summoner, LcuError> {
    let client = state.client().await.ok_or(LcuError::NotConnected)?;
    api::fetch_current_summoner(&client).await
}

#[tauri::command]
pub async fn get_ranked_stats(state: State<'_, LcuState>) -> Result<RankedStats, LcuError> {
    let client = state.client().await.ok_or(LcuError::NotConnected)?;
    api::fetch_ranked_stats(&client).await
}

#[tauri::command]
pub async fn get_settings(state: State<'_, SettingsState>) -> Result<Settings, SettingsError> {
    Ok(state.get().await)
}

/// 큐를 돌리는 중이라 자동 수락·알림·룬/스펠 자동 적용을 못 바꾸는지. 바뀌면 settings://lock
#[tauri::command]
pub fn get_settings_lock(lock: State<'_, SettingsLock>) -> bool {
    lock.is_locked()
}

/// 부분 갱신. 바뀌면 settings://changed 로 모든 화면에 알린다.
#[tauri::command]
pub async fn update_settings(
    app: AppHandle,
    state: State<'_, SettingsState>,
    patch: SettingsPatch,
) -> Result<Settings, SettingsError> {
    let settings = state.update(patch).await?;
    let _ = app.emit(SETTINGS_CHANGED_EVENT, settings);
    // 트레이 체크 메뉴도 같이
    tauri::async_runtime::spawn(crate::tray::refresh(app.clone()));
    Ok(settings)
}

#[tauri::command]
pub async fn get_champ_select(state: State<'_, RunesState>) -> Result<ChampSelectView, RuneError> {
    Ok(state.view().await)
}

/// 추천 index 를 "LOL.AIR 챔피언" 페이지에 쓴다. 결과는 champselect://changed, runes://applied 로도 알린다.
#[tauri::command]
pub async fn apply_rune_page(
    app: AppHandle,
    lcu: State<'_, LcuState>,
    runes: State<'_, RunesState>,
    index: usize,
) -> Result<String, RuneError> {
    let client = lcu
        .client()
        .await
        .ok_or_else(|| RuneError::Lcu(LcuError::NotConnected.to_string()))?;
    runes.apply(&app, &client, index).await
}

/// 룬 구조(스타일별 핵심·일반·파편 줄). 룬 화면의 "룬 구조" 보기에 쓴다.
#[tauri::command]
pub async fn get_rune_styles(
    lcu: State<'_, LcuState>,
    runes: State<'_, RunesState>,
) -> Result<Vec<RuneStyleView>, RuneError> {
    let client = lcu.client().await;
    Ok(runes.style_tree(client.as_ref()).await)
}

/// 롤 패치 버전: 연결돼 있으면 클라이언트, 아니면 Data Dragon 최신. 둘 다 안 되면 null.
#[tauri::command]
pub async fn get_game_version(lcu: State<'_, LcuState>) -> Result<Option<GameVersion>, LcuError> {
    let client = lcu.client().await;
    Ok(patch::game_version(client.as_ref(), patch::DDRAGON_VERSIONS_URL).await)
}

/// 챔피언 정보(이름·칭호·얼굴·스킬). 클라이언트 언어로.
#[tauri::command]
pub async fn get_champion_details(
    lcu: State<'_, LcuState>,
    champions: State<'_, ChampionState>,
    champion_id: i64,
) -> Result<ChampionDetails, ChampionError> {
    let client = lcu.client().await.ok_or(ChampionError::NotConnected)?;
    champions.details(&client, champion_id).await
}

/// Riot 게임 속 추천 아이템(맵에 맞게: 협곡 일반은 포지션이 있으면 그 포지션용, 칼바람은 칼바람용)
#[tauri::command]
pub async fn get_item_build(
    lcu: State<'_, LcuState>,
    champions: State<'_, ChampionState>,
    champion_id: i64,
    position: Option<String>,
    map: Option<GameMap>,
) -> Result<ItemBuild, ChampionError> {
    let client = lcu.client().await.ok_or(ChampionError::NotConnected)?;
    champions
        .item_build(
            &client,
            champion_id,
            position.as_deref(),
            map.unwrap_or_default(),
            CDRAGON_CHARACTERS,
        )
        .await
}

/// 이름·아이콘 표와 내 puuid 를 모아 전적 함수에 넘긴다
async fn with_match_context<T>(
    lcu: &LcuState,
    runes: &RunesState,
    champions: &ChampionState,
    run: impl AsyncFnOnce(&LcuClient, Option<&str>, &Lookups<'_>) -> Result<T, MatchError>,
) -> Result<T, MatchError> {
    let client = lcu.client().await.ok_or(MatchError::NotConnected)?;
    let puuid = api::fetch_current_summoner(&client)
        .await
        .ok()
        .map(|summoner| summoner.puuid);
    let game_data = runes.game_data(Some(&client)).await;
    let items = champions.item_names(&client).await;
    let lookups = Lookups {
        champions: game_data.as_ref().map(|d| &d.champions),
        spells: game_data.as_ref().map(|d| &d.spells),
        perks: game_data.as_ref().map(|d| &d.perks),
        styles: game_data.as_ref().map(|d| &d.styles),
        items: items.as_deref(),
    };
    run(&client, puuid.as_deref(), &lookups).await
}

/// 내 최근 20판 (최근 것 먼저)
#[tauri::command]
pub async fn get_recent_matches(
    lcu: State<'_, LcuState>,
    runes: State<'_, RunesState>,
    champions: State<'_, ChampionState>,
    matches: State<'_, MatchesState>,
) -> Result<Vec<MatchSummary>, MatchError> {
    with_match_context(&lcu, &runes, &champions, async |client, puuid, lookups| {
        matches.recent(client, puuid, lookups).await
    })
    .await
}

/// 지금 매칭 찾는 중이면 시작 시각·예상 시간 (창을 매칭 중에 열 때)
#[tauri::command]
pub async fn get_queue_search(
    search: State<'_, crate::matchmaking::search::QueueSearchState>,
) -> Result<Option<crate::matchmaking::search::SearchSnapshot>, ()> {
    Ok(search.current().await)
}

/// 선택 챔피언 머리글의 내 챔피언 기록 (그 맵 경기만, 다시하기 제외)
#[tauri::command]
pub async fn get_champion_record(
    lcu: State<'_, LcuState>,
    matches: State<'_, MatchesState>,
    champion_id: i64,
    map: Option<GameMap>,
) -> Result<ChampionRecord, MatchError> {
    let client = lcu.client().await.ok_or(MatchError::NotConnected)?;
    let puuid = api::fetch_current_summoner(&client)
        .await
        .ok()
        .map(|summoner| summoner.puuid);
    matches
        .champion_record(
            &client,
            puuid.as_deref(),
            champion_id,
            map.unwrap_or_default(),
        )
        .await
}

/// 경기 상세(10명, 우리 팀 먼저). 경기별로 캐시
#[tauri::command]
pub async fn get_match_detail(
    lcu: State<'_, LcuState>,
    runes: State<'_, RunesState>,
    champions: State<'_, ChampionState>,
    matches: State<'_, MatchesState>,
    game_id: i64,
) -> Result<MatchDetail, MatchError> {
    with_match_context(&lcu, &runes, &champions, async |client, puuid, lookups| {
        matches.detail(client, game_id, puuid, lookups).await
    })
    .await
}

/// 검색 경기 캐시 파일 (앱 데이터 폴더)
fn search_cache_path(app: &AppHandle) -> Option<std::path::PathBuf> {
    app.path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join("search-cache.sqlite"))
}

/// 소환사 검색 (`이름#태그`). apiBase 는 화면의 VITE_SEARCH_API_BASE, 허용한 주소만
#[tauri::command]
pub async fn search_summoner(
    api_base: String,
    riot_id: String,
    platform: String,
) -> Result<serde_json::Value, SearchError> {
    SearchApi::new(&api_base)?
        .summoner(&riot_id, &platform)
        .await
}

/// 검색한 소환사의 경기 10판 (start 부터). 경기 상세는 SQLite 에 저장해 다시 받지 않는다
#[tauri::command]
pub async fn search_matches(
    app: AppHandle,
    search: State<'_, SearchState>,
    api_base: String,
    puuid: String,
    start: u32,
) -> Result<Vec<MatchSummary>, SearchError> {
    let api = SearchApi::new(&api_base)?;
    let cache = search.cache(search_cache_path(&app)).await;
    let names = search.names(CDRAGON_KO_KR).await;
    let lookups = names.as_ref().map(|n| n.lookups()).unwrap_or_default();
    match_page(&api, &cache, &puuid, start, &lookups).await
}

/// 검색 경기 상세 (그 소환사 팀 먼저)
#[tauri::command]
pub async fn search_match_detail(
    app: AppHandle,
    search: State<'_, SearchState>,
    api_base: String,
    match_id: String,
    puuid: String,
) -> Result<MatchDetail, SearchError> {
    let api = SearchApi::new(&api_base)?;
    let cache = search.cache(search_cache_path(&app)).await;
    let names = search.names(CDRAGON_KO_KR).await;
    let lookups = names.as_ref().map(|n| n.lookups()).unwrap_or_default();
    match_detail(&api, &cache, &match_id, &puuid, &lookups).await
}

/// 로그인 시 자동 실행 상태 (OS 등록 상태, 개발 빌드면 available false)
#[tauri::command]
pub fn get_autostart(app: AppHandle) -> AutostartState {
    autostart::state(&app)
}

/// 등록·해제 뒤 다시 읽은 상태. 개발 빌드에서는 막는다
#[tauri::command]
pub fn set_autostart(app: AppHandle, enabled: bool) -> Result<AutostartState, AutostartError> {
    autostart::set(&app, enabled)
}

/// 업데이트 상태 (꺼짐·확인 중·준비된 버전·최신)
#[tauri::command]
pub async fn get_update_status(updates: State<'_, UpdateState>) -> Result<UpdateView, UpdateError> {
    Ok(updates.view().await)
}

/// 지금 확인 (새 버전이면 내려받기까지). 꺼져 있으면 그대로 상태만.
/// 확인하지 못하면(공개된 릴리스가 없어 404 등) checkFailed — "새 버전 없음"(upToDate)과 구분
#[tauri::command]
pub async fn check_for_update(
    app: AppHandle,
    updates: State<'_, UpdateState>,
) -> Result<UpdateView, UpdateError> {
    updater::check_and_download(&app).await?;
    Ok(updates.view().await)
}

/// 설치 후 다시 시작. 게임 중이면 force 없이는 inGame
#[tauri::command]
pub async fn install_update(app: AppHandle, force: bool) -> Result<(), UpdateError> {
    updater::install_and_restart(&app, force).await
}

/// 업데이트 내역: 공개 릴리스 최근 5개 (앱 실행 중 캐시)
#[tauri::command]
pub async fn get_release_notes(
    notes: State<'_, ReleaseNotesState>,
) -> Result<Vec<Release>, ReleaseNotesError> {
    notes.list(GITHUB_RELEASES).await
}

/// GitHub 릴리스 페이지를 기본 브라우저로 (주소는 고정)
#[tauri::command]
pub fn open_releases_page(app: AppHandle) -> Result<(), ReleaseNotesError> {
    app.opener()
        .open_url(RELEASES_PAGE, None::<&str>)
        .map_err(|_| ReleaseNotesError::Unavailable)
}

/// 이용약관·개인정보처리방침을 기본 브라우저로 (주소는 links.rs 에 고정)
#[tauri::command]
pub fn open_legal_page(app: AppHandle, page: LegalPage) -> Result<(), ReleaseNotesError> {
    app.opener()
        .open_url(page.url(), None::<&str>)
        .map_err(|_| ReleaseNotesError::Unavailable)
}
