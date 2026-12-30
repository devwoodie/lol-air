mod champion;
mod clock;
mod commands;
mod error_body;
mod lcu;
mod live;
mod matches;
mod matchmaking;
mod patch;
mod runes;
mod search;
mod settings;
mod spells;

use champion::state::ChampionState;
use lcu::watcher::{LcuState, watch};
use matches::state::MatchesState;
use runes::state::RunesState;
use search::state::SearchState;
use settings::store::SettingsState;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .manage(LcuState::default())
        .manage(RunesState::default())
        .manage(ChampionState::default())
        .manage(MatchesState::default())
        .manage(SearchState::default())
        .setup(|app| {
            app.manage(SettingsState::load(app.handle())?);
            tauri::async_runtime::spawn(watch(app.handle().clone()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::lcu_status,
            commands::get_current_summoner,
            commands::get_ranked_stats,
            commands::get_settings,
            commands::update_settings,
            commands::get_champ_select,
            commands::apply_rune_page,
            commands::get_rune_styles,
            commands::get_game_version,
            commands::get_champion_details,
            commands::get_item_build,
            commands::get_recent_matches,
            commands::get_match_detail,
            commands::search_summoner,
            commands::search_matches,
            commands::search_match_detail,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
