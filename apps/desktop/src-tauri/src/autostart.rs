//! 로그인 시 자동 실행 (tauri-plugin-autostart: macOS LaunchAgent, Windows 레지스트리 Run).
//! 상태의 주인은 OS 등록 상태라 따로 저장하지 않는다. 기본 켜짐은 설치된 앱을 처음 켤 때 한 번 등록하는 것으로 한다.

use std::path::Path;

use serde::Serialize;
use tauri::{AppHandle, Manager};
use tauri_plugin_autostart::ManagerExt;
use thiserror::Error;

use crate::error_body::{ErrorKind, serialize_as_error_body};
use crate::settings::store::SettingsState;

/// 자동 실행으로 켜질 때 붙는 인자. 이미 켜진 앱에 자동 실행이 겹친 경우를 가려낸다
pub const AUTOSTART_ARG: &str = "--autostart";

/// 개발 빌드(tauri dev)에서 등록하면 개발용 실행 파일이 로그인 항목에 남으므로 막는다
pub const AVAILABLE: bool = !cfg!(debug_assertions);

/// 실행 인자에 자동 실행 표시가 있는지 (첫 번째 인자는 실행 파일 경로라도 상관없다)
pub fn launched_by_autostart<I, S>(args: I) -> bool
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    args.into_iter().any(|arg| arg.as_ref() == AUTOSTART_ARG)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AutostartState {
    pub enabled: bool,
    /// 설치된(릴리스) 앱에서만 true
    pub available: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum AutostartError {
    #[error("설치된 앱에서만 설정할 수 있어요")]
    Unavailable,
    #[error("자동 실행 설정을 바꾸지 못했어요")]
    Failed,
}

impl ErrorKind for AutostartError {
    fn kind(&self) -> &'static str {
        match self {
            Self::Unavailable => "unavailable",
            Self::Failed => "failed",
        }
    }
}

serialize_as_error_body!(AutostartError);

pub fn state(app: &AppHandle) -> AutostartState {
    AutostartState {
        // 못 읽으면 꺼진 것으로 보여 준다
        enabled: app.autolaunch().is_enabled().unwrap_or(false),
        available: AVAILABLE,
    }
}

/// 등록해도 되는 자리에 설치됐는지. Mac 에서 설치 창(DMG)이나 격리된 임시 경로로 켠 앱을 등록하면
/// 다음 로그인 때 그 경로가 없어 실행되지 않는다
fn is_installed_path(exe: &Path) -> bool {
    !exe.starts_with("/Volumes")
        && !exe
            .components()
            .any(|part| part.as_os_str() == "AppTranslocation")
}

/// 기본 켜짐: 설치된 앱에서 한 번만 등록한다. 그 뒤에 사용자가 끄면 다시 켜지 않는다.
/// 등록에 실패하면 다음에 켤 때 다시 한다
pub fn enable_by_default(app: &AppHandle) {
    let settings = app.state::<SettingsState>();
    let installed = std::env::current_exe().is_ok_and(|exe| is_installed_path(&exe));
    if !AVAILABLE || !installed || settings.autostart_decided() {
        return;
    }
    let manager = app.autolaunch();
    if manager.is_enabled().unwrap_or(false) || manager.enable().is_ok() {
        settings.mark_autostart_decided();
    }
}

/// 등록·해제 뒤 OS 상태를 다시 읽어 돌려준다
pub fn set(app: &AppHandle, enabled: bool) -> Result<AutostartState, AutostartError> {
    if !AVAILABLE {
        return Err(AutostartError::Unavailable);
    }
    let manager = app.autolaunch();
    let result = if enabled {
        manager.enable()
    } else {
        manager.disable()
    };
    result.map_err(|_| AutostartError::Failed)?;
    // 직접 고른 값을 기본값이 덮지 않게
    app.state::<SettingsState>().mark_autostart_decided();
    Ok(state(app))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn 자동_실행으로_켜졌는지_인자로_안다() {
        assert!(launched_by_autostart([
            "/Applications/LOL.AIR.app/x",
            "--autostart"
        ]));
        assert!(launched_by_autostart(vec!["--autostart".to_owned()]));
        assert!(!launched_by_autostart(["/Applications/LOL.AIR.app/x"]));
        assert!(!launched_by_autostart(["x", "--autostart=1", "autostart"]));
        assert!(!launched_by_autostart(Vec::<String>::new()));
    }

    #[test]
    fn 설치_창이나_임시_경로에서는_등록하지_않는다() {
        for path in [
            "/Applications/LOL.AIR.app/Contents/MacOS/lol-air",
            "/Users/me/Applications/LOL.AIR.app/Contents/MacOS/lol-air",
            r"C:\Users\me\AppData\Local\LOL.AIR\lol-air.exe",
        ] {
            assert!(is_installed_path(Path::new(path)), "{path}");
        }
        for path in [
            "/Volumes/LOL.AIR/LOL.AIR.app/Contents/MacOS/lol-air",
            "/private/var/folders/x/T/AppTranslocation/1/d/LOL.AIR.app/Contents/MacOS/lol-air",
        ] {
            assert!(!is_installed_path(Path::new(path)), "{path}");
        }
    }

    // 테스트 빌드는 개발 빌드라 자동 실행 설정이 막혀 있어야 한다 (컴파일할 때 확인)
    const _: () = assert!(!AVAILABLE);

    #[test]
    fn 오류는_kind_와_문구로() {
        assert_eq!(
            serde_json::to_value(AutostartError::Unavailable).unwrap(),
            json!({ "kind": "unavailable", "message": "설치된 앱에서만 설정할 수 있어요" })
        );
        assert_eq!(
            serde_json::to_value(AutostartState {
                enabled: true,
                available: false
            })
            .unwrap(),
            json!({ "enabled": true, "available": false })
        );
    }
}
