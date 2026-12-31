mod commands;
mod lcu;
mod live;
mod matchmaking;
mod settings;

use lcu::watcher::{LcuState, watch};
use settings::store::SettingsState;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .manage(LcuState::default())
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
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
