//! 화면(React)에서 invoke 로 부르는 Tauri 명령.

use tauri::{AppHandle, Emitter, State};

use crate::lcu::api;
use crate::lcu::error::LcuError;
use crate::lcu::models::{RankedStats, Summoner};
use crate::lcu::status::ConnectionStatus;
use crate::lcu::watcher::LcuState;
use crate::runes::apply::RuneError;
use crate::runes::state::RunesState;
use crate::runes::styles::RuneStyleView;
use crate::runes::view::ChampSelectView;
use crate::settings::model::{Settings, SettingsError, SettingsPatch};
use crate::settings::store::{SETTINGS_CHANGED_EVENT, SettingsState};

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

/// 부분 갱신. 바뀌면 settings://changed 로 모든 화면에 알린다.
#[tauri::command]
pub async fn update_settings(
    app: AppHandle,
    state: State<'_, SettingsState>,
    patch: SettingsPatch,
) -> Result<Settings, SettingsError> {
    let settings = state.update(patch).await?;
    let _ = app.emit(SETTINGS_CHANGED_EVENT, settings);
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
