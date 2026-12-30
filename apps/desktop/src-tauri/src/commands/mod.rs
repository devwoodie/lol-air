//! 화면(React)에서 invoke 로 부르는 Tauri 명령.

use tauri::State;

use crate::lcu::api;
use crate::lcu::error::LcuError;
use crate::lcu::models::{RankedStats, Summoner};
use crate::lcu::status::ConnectionStatus;
use crate::lcu::watcher::LcuState;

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
