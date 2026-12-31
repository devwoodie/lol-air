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
mod tray;

use champion::state::ChampionState;
use lcu::watcher::{LcuState, watch};
use matches::state::MatchesState;
use runes::state::RunesState;
use search::state::SearchState;
use settings::store::SettingsState;
use tauri::{Manager, RunEvent, WindowEvent};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // 두 번 실행하면 새로 띄우지 않고 이미 켜진 창을 보여 준다 (플러그인 중 가장 먼저)
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            tray::show_main_window(app);
        }))
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_notification::init())
        .manage(LcuState::default())
        .manage(RunesState::default())
        .manage(ChampionState::default())
        .manage(MatchesState::default())
        .manage(SearchState::default())
        .setup(|app| {
            app.manage(SettingsState::load(app.handle())?);
            tray::setup(app)?;
            tauri::async_runtime::spawn(watch(app.handle().clone()));
            Ok(())
        })
        // 창 닫기(빨간 버튼·닫기 버튼·Cmd+W·Alt+F4)는 끝내지 않고 숨긴다. 진짜 종료는 트레이 "종료"·Cmd+Q
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                tray::hide_main_window(window.app_handle());
            }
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
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            // Mac: 창을 숨긴 채 Dock 아이콘을 누르면 다시 보인다
            #[cfg(target_os = "macos")]
            if let RunEvent::Reopen { .. } = event {
                tray::show_main_window(app);
            }
            #[cfg(not(target_os = "macos"))]
            let _ = (app, event);
        });
}
