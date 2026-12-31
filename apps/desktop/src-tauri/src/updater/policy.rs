//! 업데이트 판단 (순수 함수): 게임 중인지, 알림을 지금 보낼지, 확인 주기, 버전 표시, 켜도 되는지.

use std::time::Duration;

/// 앱 시작 뒤 첫 확인까지
pub const FIRST_CHECK_DELAY: Duration = Duration::from_secs(30);
/// 그 뒤 확인 주기
pub const CHECK_INTERVAL: Duration = Duration::from_secs(6 * 60 * 60);

/// 매칭 수락 ~ 게임 끝 처리까지. 이때는 재시작·알림·종료 시 설치를 하지 않는다
const BUSY_PHASES: [&str; 7] = [
    "ReadyCheck",
    "ChampSelect",
    "GameStart",
    "InProgress",
    "Reconnect",
    "WaitingForStats",
    "PreEndOfGame",
];

/// 게임 단계(gameflow-phase)가 바쁜지. 롤에 연결 안 돼 있으면(None) 바쁘지 않다
pub fn is_busy(phase: Option<&str>) -> bool {
    phase.is_some_and(|phase| BUSY_PHASES.contains(&phase))
}

/// "업데이트 준비됨" 알림을 지금 보낼지. 챔피언 선택·게임 중이면 게임이 끝난 뒤(None·EndOfGame 등)로 미룬다
pub fn should_notify_now(phase: Option<&str>) -> bool {
    !is_busy(phase)
}

/// 다음 확인까지 기다릴 시간
pub fn next_check_delay(first: bool) -> Duration {
    if first {
        FIRST_CHECK_DELAY
    } else {
        CHECK_INTERVAL
    }
}

/// "0.2.0" → "v0.2.0" (이미 v 가 있으면 그대로)
pub fn version_label(version: &str) -> String {
    let version = version.trim();
    if version.starts_with('v') {
        version.to_owned()
    } else {
        format!("v{version}")
    }
}

/// 업데이트를 켤지: 릴리스 빌드이고 공개 키가 있을 때만 (키가 없으면 플러그인을 붙이지 않는다)
pub fn updater_enabled(pubkey: &str, debug_build: bool) -> bool {
    !debug_build && !pubkey.trim().is_empty()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 바쁜_게임_단계() {
        for phase in [
            "ReadyCheck",
            "ChampSelect",
            "GameStart",
            "InProgress",
            "Reconnect",
        ] {
            assert!(is_busy(Some(phase)), "{phase}");
        }
        for phase in ["None", "Lobby", "Matchmaking", "EndOfGame"] {
            assert!(!is_busy(Some(phase)), "{phase}");
        }
        assert!(!is_busy(None));
    }

    #[test]
    fn 알림은_게임이_끝난_뒤() {
        assert!(!should_notify_now(Some("ChampSelect")));
        assert!(!should_notify_now(Some("InProgress")));
        assert!(should_notify_now(Some("EndOfGame")));
        assert!(should_notify_now(Some("None")));
        assert!(should_notify_now(None));
    }

    #[test]
    fn 확인_주기() {
        assert_eq!(next_check_delay(true), Duration::from_secs(30));
        assert_eq!(next_check_delay(false), Duration::from_secs(21_600));
    }

    #[test]
    fn 버전_표시() {
        assert_eq!(version_label("0.2.0"), "v0.2.0");
        assert_eq!(version_label("v0.2.0"), "v0.2.0");
        assert_eq!(version_label(" 1.0.0 "), "v1.0.0");
    }

    #[test]
    fn 릴리스_빌드이고_공개_키가_있을_때만() {
        assert!(updater_enabled("dW50cnVzdGVk", false));
        assert!(!updater_enabled("", false));
        assert!(!updater_enabled("   ", false));
        assert!(!updater_enabled("dW50cnVzdGVk", true));
    }
}
