//! 트레이·메뉴 막대 상주: 아이콘·메뉴, 창 숨김, 연결 상태·설정과 동기화.
//! 상태는 기존 LcuState·SettingsState 를 읽기만 한다(새 상태를 두지 않는다).

pub mod text;

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::image::Image;
use tauri::menu::{CheckMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{App, AppHandle, Emitter, Manager, Wry};
use tauri_plugin_notification::NotificationExt;

use crate::clock::now_millis;
use crate::lcu::api;
use crate::lcu::status::ConnectionStatus;
use crate::lcu::watcher::LcuState;
use crate::matchmaking::search::{QueueSearchState, tray_search_line};
use crate::settings::lock::SettingsLock;
use crate::settings::model::{AutoAcceptPatch, RuneAutoApplyPatch, Settings, SettingsPatch};
use crate::settings::store::{SETTINGS_CHANGED_EVENT, SettingsState};

use text::{hide_hint_body, left_click_opens_window, should_show_hide_hint, status_line, tooltip};

const TRAY_ID: &str = "main";
pub const MAIN_WINDOW: &str = "main";

const MENU_OPEN: &str = "open";
const MENU_AUTO_ACCEPT: &str = "auto-accept";
const MENU_RUNE_AUTO_APPLY: &str = "rune-auto-apply";
const MENU_QUIT: &str = "quit";
const MENU_INSTALL_UPDATE: &str = "install-update";

const MACOS: bool = cfg!(target_os = "macos");

/// Mac 메뉴 막대: 한 줄 바람 단색 템플릿(pnpm logo 로 생성). Windows: 앱 아이콘
const MAC_TEMPLATE_ICON: &[u8] = include_bytes!("../../icons/tray/tray-template@2x.png");
const APP_ICON: &[u8] = include_bytes!("../../icons/32x32.png");

/// 나중에 문구·체크를 바꿀 메뉴 항목
pub struct TrayMenu {
    menu: Menu<Wry>,
    status: MenuItem<Wry>,
    auto_accept: CheckMenuItem<Wry>,
    rune_auto_apply: CheckMenuItem<Wry>,
    /// 업데이트가 준비되면 "종료" 위에 끼워 넣는다
    install_update: MenuItem<Wry>,
    install_update_shown: AtomicBool,
}

/// 업데이트가 준비되면 "업데이트 설치 후 다시 시작 (v0.2.0)" 항목을 "종료" 위에 한 번 넣는다
pub fn show_update_item(app: &AppHandle, version: &str) {
    let Some(tray) = app.try_state::<TrayMenu>() else {
        return;
    };
    let _ = tray
        .install_update
        .set_text(format!("업데이트 설치 후 다시 시작 ({version})"));
    if tray.install_update_shown.swap(true, Ordering::SeqCst) {
        return;
    }
    // 마지막 항목이 "종료"
    let position = tray
        .menu
        .items()
        .map(|items| items.len())
        .unwrap_or(1)
        .saturating_sub(1);
    let _ = tray.menu.insert(&tray.install_update, position);
}

/// 메인 창을 보이고 앞으로 (트레이 "열기", Windows 왼쪽 클릭, Dock 다시 열기, 두 번째 실행)
pub fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// 창 닫기 → 숨김. 처음 한 번만 "계속 실행 중" 알림
pub fn hide_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN_WINDOW) {
        let _ = window.hide();
    }
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let shown = app.state::<SettingsState>().take_tray_hint_shown();
        if should_show_hide_hint(shown) {
            let _ = app
                .notification()
                .builder()
                .title("LOL.AIR")
                .body(hide_hint_body(MACOS))
                .show();
        }
    });
}

pub fn setup(app: &App) -> tauri::Result<()> {
    let handle = app.handle();
    let status = MenuItem::with_id(
        handle,
        "status",
        status_line(ConnectionStatus::Waiting, None),
        false,
        None::<&str>,
    )?;
    let open = MenuItem::with_id(handle, MENU_OPEN, "LOL.AIR 열기", true, None::<&str>)?;
    let auto_accept = CheckMenuItem::with_id(
        handle,
        MENU_AUTO_ACCEPT,
        "자동 수락 (3초 뒤)",
        true,
        false,
        None::<&str>,
    )?;
    let rune_auto_apply = CheckMenuItem::with_id(
        handle,
        MENU_RUNE_AUTO_APPLY,
        "룬/스펠 자동 적용",
        true,
        true,
        None::<&str>,
    )?;
    let quit = MenuItem::with_id(handle, MENU_QUIT, "종료", true, None::<&str>)?;
    let install_update = MenuItem::with_id(
        handle,
        MENU_INSTALL_UPDATE,
        "업데이트 설치 후 다시 시작",
        true,
        None::<&str>,
    )?;
    let menu = Menu::with_items(
        handle,
        &[
            &status,
            &open,
            &PredefinedMenuItem::separator(handle)?,
            &auto_accept,
            &rune_auto_apply,
            &PredefinedMenuItem::separator(handle)?,
            &quit,
        ],
    )?;

    let builder = TrayIconBuilder::with_id(TRAY_ID);
    // Mac: 템플릿(알파만 써서 밝은·어두운 메뉴 막대에 맞춰 색이 바뀜). Windows: 앱 아이콘 그대로
    let builder = if MACOS {
        builder.icon_templated(Image::from_bytes(MAC_TEMPLATE_ICON)?)
    } else {
        builder.icon(Image::from_bytes(APP_ICON)?)
    };
    builder
        .tooltip(tooltip(ConnectionStatus::Waiting))
        .menu(&menu)
        // Mac: 클릭하면 메뉴. Windows: 왼쪽 클릭은 창 열기, 오른쪽 클릭이 메뉴
        .show_menu_on_left_click(!left_click_opens_window(MACOS))
        .on_menu_event(on_menu_event)
        .on_tray_icon_event(on_tray_icon_event)
        .build(app)?;

    app.manage(TrayMenu {
        menu,
        status,
        auto_accept,
        rune_auto_apply,
        install_update,
        install_update_shown: AtomicBool::new(false),
    });
    tauri::async_runtime::spawn(refresh(handle.clone()));
    Ok(())
}

fn on_tray_icon_event(tray: &TrayIcon<Wry>, event: TrayIconEvent) {
    if !left_click_opens_window(MACOS) {
        return;
    }
    if let TrayIconEvent::Click {
        button: MouseButton::Left,
        button_state: MouseButtonState::Up,
        ..
    } = event
    {
        show_main_window(tray.app_handle());
    }
}

fn on_menu_event(app: &AppHandle, event: MenuEvent) {
    match event.id().as_ref() {
        MENU_OPEN => show_main_window(app),
        MENU_QUIT => {
            // 받아 둔 업데이트가 있고 게임 중이 아니면 설치하고 끝낸다
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                crate::updater::install_on_quit(&app).await;
                app.exit(0);
            });
        }
        MENU_INSTALL_UPDATE => {
            // 메뉴에서 직접 고른 것이라 게임 중이어도 진행
            let app = app.clone();
            tauri::async_runtime::spawn(async move {
                let _ = crate::updater::install_and_restart(&app, true).await;
            });
        }
        MENU_AUTO_ACCEPT => toggle(app, Toggle::AutoAccept),
        MENU_RUNE_AUTO_APPLY => toggle(app, Toggle::RuneAutoApply),
        _ => {}
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Toggle {
    AutoAccept,
    RuneAutoApply,
}

/// 저장된 값을 뒤집는 patch (메뉴 체크 표시가 스스로 바뀌는지와 상관없이 저장값이 기준)
fn flip(toggle: Toggle, current: &Settings) -> SettingsPatch {
    match toggle {
        Toggle::AutoAccept => SettingsPatch {
            auto_accept: Some(AutoAcceptPatch {
                enabled: Some(!current.auto_accept.enabled),
            }),
            ..SettingsPatch::default()
        },
        Toggle::RuneAutoApply => SettingsPatch {
            rune_auto_apply: Some(RuneAutoApplyPatch {
                enabled: Some(!current.rune_auto_apply.enabled),
            }),
            ..SettingsPatch::default()
        },
    }
}

/// 메뉴에서 켜고 끄기 → 저장 → settings://changed (화면도 바뀜) → 메뉴 체크를 저장값으로 맞춤
fn toggle(app: &AppHandle, toggle: Toggle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let state = app.state::<SettingsState>();
        let current = state.get().await;
        // 메뉴를 펼친 사이에 큐가 시작됐을 수 있다
        if !app.state::<SettingsLock>().is_locked()
            && let Ok(settings) = state.update(flip(toggle, &current)).await
        {
            let _ = app.emit(SETTINGS_CHANGED_EVENT, settings);
        }
        refresh(app.clone()).await;
    });
}

/// 연결 상태·소환사 이름·설정에 맞춰 메뉴 첫 줄·체크·툴팁을 맞춘다. 매칭 중이면 첫 줄·툴팁은 "매칭 중 N분"
pub async fn refresh(app: AppHandle) {
    let lcu = app.state::<LcuState>();
    let status = lcu.status().await;
    let searching = app
        .state::<QueueSearchState>()
        .current()
        .await
        .map(|search| tray_search_line(now_millis().saturating_sub(search.started_at) / 1000));
    let game_name = match (status, lcu.client().await) {
        (ConnectionStatus::Connected, Some(client)) => api::fetch_current_summoner(&client)
            .await
            .ok()
            .map(|summoner| summoner.game_name),
        _ => None,
    };
    let settings = app.state::<SettingsState>().get().await;
    // 큐를 돌리는 동안에는 누를 수 없게
    let editable = !app.state::<SettingsLock>().is_locked();
    if let Some(menu) = app.try_state::<TrayMenu>() {
        let _ = menu.status.set_text(
            searching
                .clone()
                .unwrap_or_else(|| status_line(status, game_name.as_deref())),
        );
        let _ = menu.auto_accept.set_enabled(editable);
        let _ = menu.rune_auto_apply.set_enabled(editable);
        let _ = menu.auto_accept.set_checked(settings.auto_accept.enabled);
        let _ = menu
            .rune_auto_apply
            .set_checked(settings.rune_auto_apply.enabled);
    }
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let text = searching.map_or_else(
            || tooltip(status).to_owned(),
            |line| format!("LOL.AIR · {line}"),
        );
        let _ = tray.set_tooltip(Some(text));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings::model::apply_patch;

    #[test]
    fn 메뉴_토글은_저장값을_뒤집는다() {
        let settings = Settings::default();
        let on = apply_patch(settings, flip(Toggle::AutoAccept, &settings));
        assert!(on.auto_accept.enabled);
        assert_eq!(on.rune_auto_apply, settings.rune_auto_apply);
        let off = apply_patch(on, flip(Toggle::AutoAccept, &on));
        assert!(!off.auto_accept.enabled);
        let rune_off = apply_patch(settings, flip(Toggle::RuneAutoApply, &settings));
        assert!(!rune_off.rune_auto_apply.enabled);
        assert_eq!(rune_off.auto_accept, settings.auto_accept);
    }
}
