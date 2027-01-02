mod autostart;
mod champion;
mod clock;
mod commands;
mod error_body;
mod game_mode;
mod lcu;
mod links;
mod live;
mod lp;
mod matches;
mod matchmaking;
mod patch;
mod releases;
mod runes;
mod search;
mod settings;
mod spells;
mod tray;
mod updater;
mod window_icon;

use champion::state::ChampionState;
use lcu::watcher::{LcuState, watch};
use matches::state::MatchesState;
use runes::state::RunesState;
use search::state::SearchState;
use settings::store::SettingsState;
use tauri::{Manager, WindowEvent};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let context = tauri::generate_context!();
    // 업데이트는 릴리스 빌드이고 tauri.conf.json plugins.updater.pubkey 가 있을 때만 켠다
    let pubkey = context
        .config()
        .plugins
        .0
        .get("updater")
        .and_then(|updater| updater.get("pubkey"))
        .and_then(|pubkey| pubkey.as_str())
        .unwrap_or_default();
    let updates = updater::policy::updater_enabled(pubkey, cfg!(debug_assertions));
    let builder = tauri::Builder::default();
    let builder = if updates {
        builder.plugin(tauri_plugin_updater::Builder::new().build())
    } else {
        builder
    };
    builder
        // 두 번 실행하면 새로 띄우지 않고 이미 켜진 창을 보여 준다 (플러그인 중 가장 먼저)
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            // 이미 켜져 있을 때 사용자가 다시 열면 창을 보여 준다 (자동 실행이 겹친 경우는 그대로)
            if !autostart::launched_by_autostart(&args) {
                tray::show_main_window(app);
            }
        }))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![autostart::AUTOSTART_ARG]),
        ))
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_notification::init())
        .manage(LcuState::default())
        .manage(RunesState::default())
        .manage(settings::lock::SettingsLock::default())
        .manage(ChampionState::default())
        .manage(MatchesState::default())
        .manage(matchmaking::search::QueueSearchState::default())
        .manage(lp::tracker::LpTracker::default())
        .manage(SearchState::default())
        .manage(releases::ReleaseNotesState::default())
        .setup(move |app| {
            app.manage(SettingsState::load(app.handle())?);
            app.manage(updater::UpdateState::new(
                updates,
                app.package_info().version.to_string(),
            ));
            tray::setup(app)?;
            updater::spawn_checks(app.handle().clone());
            // 백엔드(LCU 감시 → 자동 수락·룬·알림)는 창과 상관없이 늘 시작한다
            tauri::async_runtime::spawn(watch(app.handle().clone()));
            autostart::enable_by_default(app.handle());
            // 보이기 전에 넣어야 처음부터 Alt+Tab·작업 표시줄에 앱 아이콘이 나온다 (Windows)
            if let Some(window) = app.get_webview_window(tray::MAIN_WINDOW) {
                window_icon::set_large_icon(&window);
            }
            // 창은 숨긴 채 만들어지고(tauri.conf.json visible false) 준비가 끝나면 보인다.
            // 컴퓨터를 켤 때 자동 실행돼도 켜진 줄 알 수 있게 똑같이 보인다
            tray::show_main_window(app.handle());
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
            commands::get_settings_lock,
            commands::get_champ_select,
            commands::apply_rune_page,
            commands::get_rune_styles,
            commands::get_game_version,
            commands::get_champion_details,
            commands::get_item_build,
            commands::get_recent_matches,
            commands::get_match_detail,
            commands::get_champion_record,
            commands::get_queue_search,
            commands::search_summoner,
            commands::search_matches,
            commands::search_match_detail,
            commands::get_autostart,
            commands::set_autostart,
            commands::get_update_status,
            commands::check_for_update,
            commands::install_update,
            commands::get_release_notes,
            commands::open_releases_page,
            commands::open_legal_page,
        ])
        .build(context)
        .expect("error while building tauri application")
        .run(|app, event| {
            // Mac: 창을 숨긴 채 Dock 아이콘을 누르면 다시 보인다
            // RunEvent::Reopen 은 macOS 에만 있어서 경로로 쓴다(다른 OS 에서 쓰지 않는 import 경고가 나지 않게)
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = event {
                tray::show_main_window(app);
            }
            #[cfg(not(target_os = "macos"))]
            let _ = (app, event);
        });
}
