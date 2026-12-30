mod commands;
mod lcu;
mod live;

use lcu::watcher::{LcuState, watch};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(LcuState::default())
        .setup(|app| {
            tauri::async_runtime::spawn(watch(app.handle().clone()));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::lcu_status,
            commands::get_current_summoner,
            commands::get_ranked_stats,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
