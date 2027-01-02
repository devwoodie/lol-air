//! Windows 창의 큰 아이콘(ICON_BIG). Alt+Tab·작업 표시줄이 쓴다.
//! Tauri 는 작은 아이콘(ICON_SMALL)만 넣어서, 비워 두면 아이콘 없는 앱처럼 보일 수 있다.
//! (Tauri 가 큰 아이콘도 넣게 되면 이 파일은 지운다: tauri-apps/tauri PR 16531)

use tauri::WebviewWindow;

/// 실행 파일에 든 앱 아이콘을 창의 큰 아이콘으로 넣는다. 실패해도 앱은 그대로 켠다
#[cfg(windows)]
pub fn set_large_icon(window: &WebviewWindow) {
    if let Err(error) = try_set_large_icon(window) {
        eprintln!("창의 큰 아이콘을 넣지 못했어요: {error}");
    }
}

/// Windows 에만 있는 일이라 다른 OS 에서는 하지 않는다
#[cfg(not(windows))]
pub fn set_large_icon(_window: &WebviewWindow) {}

#[cfg(windows)]
fn try_set_large_icon(window: &WebviewWindow) -> Result<(), Box<dyn std::error::Error>> {
    use tauri::utils::platform::WINDOWS_APP_ICON_RESOURCE_ID;
    use windows::Win32::Foundation::{LPARAM, WPARAM};
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::UI::WindowsAndMessaging::{
        ICON_BIG, IMAGE_ICON, LR_DEFAULTSIZE, LR_SHARED, LoadImageW, SendMessageW, WM_SETICON,
    };
    use windows::core::PCWSTR;

    let hwnd = window.hwnd()?;
    // SAFETY: 리소스 번호를 포인터 자리에 넣는 것은 Win32 의 정해진 방식(MAKEINTRESOURCE)이다.
    // LR_SHARED 로 읽은 아이콘은 시스템이 관리해서 창이 살아 있는 동안 유효하고 지우지 않아도 된다.
    // 크기 0 + LR_DEFAULTSIZE 는 화면 배율에 맞는 큰 아이콘 크기를 고른다.
    unsafe {
        let module = GetModuleHandleW(PCWSTR::null())?;
        let icon = LoadImageW(
            Some(module.into()),
            PCWSTR(WINDOWS_APP_ICON_RESOURCE_ID as usize as *const u16),
            IMAGE_ICON,
            0,
            0,
            LR_DEFAULTSIZE | LR_SHARED,
        )?;
        SendMessageW(
            hwnd,
            WM_SETICON,
            Some(WPARAM(ICON_BIG as usize)),
            Some(LPARAM(icon.0 as isize)),
        );
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    /// icon.ico 에 든 그림 크기들 (ICO 머리말: 6바이트 + 그림마다 16바이트, 너비 0 은 256)
    fn ico_sizes(ico: &[u8]) -> Vec<u32> {
        let count = u16::from_le_bytes([ico[4], ico[5]]) as usize;
        (0..count)
            .map(|index| match ico[6 + index * 16] {
                0 => 256,
                width => u32::from(width),
            })
            .collect()
    }

    #[test]
    fn 앱_아이콘에_화면_배율별_큰_아이콘이_들어_있다() {
        let sizes = ico_sizes(include_bytes!("../icons/icon.ico"));
        // 배율 100%·150%·200% 의 큰 아이콘 크기
        for size in [32, 48, 64] {
            assert!(sizes.contains(&size), "{size}px 없음: {sizes:?}");
        }
    }
}
