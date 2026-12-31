//! 트레이 문구와 판단 (순수 함수).

use crate::lcu::status::ConnectionStatus;

/// 메뉴 첫 줄 (누를 수 없음)
pub fn status_line(status: ConnectionStatus, game_name: Option<&str>) -> String {
    match (
        status,
        game_name.map(str::trim).filter(|name| !name.is_empty()),
    ) {
        (ConnectionStatus::Connected, Some(name)) => format!("롤 클라이언트 연결됨 · {name}"),
        (ConnectionStatus::Connected, None) => "롤 클라이언트 연결됨".to_owned(),
        _ => "롤을 기다리는 중".to_owned(),
    }
}

/// 아이콘에 마우스를 올렸을 때
pub fn tooltip(status: ConnectionStatus) -> &'static str {
    match status {
        ConnectionStatus::Connected => "LOL.AIR · 롤 연결됨",
        _ => "LOL.AIR · 롤을 기다리는 중",
    }
}

/// 창을 처음 닫을 때만 "계속 실행 중" 안내를 보낸다
pub fn should_show_hide_hint(already_shown: bool) -> bool {
    !already_shown
}

/// 창을 닫아도 계속 실행 중이라는 안내 (OS 마다 아이콘 위치 이름이 다르다)
pub fn hide_hint_body(macos: bool) -> &'static str {
    if macos {
        "LOL.AIR는 메뉴 막대에서 계속 실행 중이에요"
    } else {
        "LOL.AIR는 작업 표시줄 알림 영역에서 계속 실행 중이에요"
    }
}

/// 트레이 아이콘 왼쪽 클릭으로 창을 열지 (Windows 관례). Mac 은 클릭하면 메뉴
pub fn left_click_opens_window(macos: bool) -> bool {
    !macos
}

#[cfg(test)]
mod tests {
    use super::*;
    use ConnectionStatus::*;

    #[test]
    fn 메뉴_첫_줄() {
        assert_eq!(
            status_line(Connected, Some("Hide on bush")),
            "롤 클라이언트 연결됨 · Hide on bush"
        );
        assert_eq!(status_line(Connected, Some("  ")), "롤 클라이언트 연결됨");
        assert_eq!(status_line(Connected, None), "롤 클라이언트 연결됨");
        assert_eq!(status_line(Waiting, Some("이름")), "롤을 기다리는 중");
        assert_eq!(status_line(Disconnected, None), "롤을 기다리는 중");
    }

    #[test]
    fn 툴팁() {
        assert_eq!(tooltip(Connected), "LOL.AIR · 롤 연결됨");
        assert_eq!(tooltip(Waiting), "LOL.AIR · 롤을 기다리는 중");
        assert_eq!(tooltip(Disconnected), "LOL.AIR · 롤을 기다리는 중");
    }

    #[test]
    fn 숨김_안내는_처음_한_번() {
        assert!(should_show_hide_hint(false));
        assert!(!should_show_hide_hint(true));
        assert!(hide_hint_body(true).contains("메뉴 막대"));
        assert!(hide_hint_body(false).contains("알림 영역"));
    }

    #[test]
    fn 왼쪽_클릭은_windows_만_창_열기() {
        assert!(left_click_opens_window(false));
        assert!(!left_click_opens_window(true));
    }
}
