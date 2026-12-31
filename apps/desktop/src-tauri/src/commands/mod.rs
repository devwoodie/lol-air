//! 화면(React)에서 invoke 로 부르는 Tauri 명령.

use tauri::{AppHandle, Emitter, State};

use crate::lcu::api;
use crate::lcu::error::LcuError;
use crate::lcu::models::{RankedStats, Summoner};
use crate::lcu::status::ConnectionStatus;
use crate::lcu::watcher::LcuState;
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
