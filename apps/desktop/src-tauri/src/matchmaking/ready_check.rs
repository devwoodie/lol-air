//! 매칭 수락 창(ready-check) 판단. 엔드포인트·필드는 공식 문서가 없어 실제 클라이언트로 확인 필요.

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::settings::model::{AUTO_ACCEPT_DELAY, AutoAccept};

#[derive(Debug, Clone, PartialEq, Eq, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ReadyCheck {
    /// "InProgress", "EveryoneReady", "Invalid" 등
    pub state: String,
    /// "None", "Accepted", "Declined"
    pub player_response: String,
}

impl ReadyCheck {
    /// 이벤트·응답 data 를 읽는다. 없거나(null) 모양이 틀리면 None.
    pub fn from_value(value: &Value) -> Option<Self> {
        if !value.is_object() {
            return None;
        }
        serde_json::from_value(value.clone()).ok()
    }
}

/// 아직 응답하지 않은 수락 창인지 (자동 수락 직전 재확인에도 쓴다)
pub fn is_pending(ready_check: &ReadyCheck) -> bool {
    ready_check.state == "InProgress" && ready_check.player_response == "None"
}

/// 같은 수락 창을 한 번만 처리하도록 기억한다. 수락 창이 끝나면(InProgress 가 아니거나 없음) 다시 받을 수 있다.
#[derive(Debug, Default)]
pub struct ReadyCheckTracker {
    handled: bool,
    last: Option<(String, String)>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Observation {
    /// 새로 잡힌 게임 → 알림·자동 수락 처리
    pub found: bool,
    /// 화면에 보낼 만큼 상태가 바뀜
    pub changed: bool,
}

impl ReadyCheckTracker {
    pub fn observe(&mut self, ready_check: Option<&ReadyCheck>) -> Observation {
        let current = ready_check.map(|rc| (rc.state.clone(), rc.player_response.clone()));
        let changed = current != self.last;
        self.last = current;

        let in_progress = ready_check.is_some_and(|rc| rc.state == "InProgress");
        if !in_progress {
            self.handled = false;
            return Observation {
                found: false,
                changed,
            };
        }
        let found = !self.handled && ready_check.is_some_and(is_pending);
        if found {
            self.handled = true;
        }
        Observation { found, changed }
    }
}

/// 게임 잡힘 알림 본문
pub fn notification_body(auto_accept: AutoAccept) -> String {
    if auto_accept.enabled {
        format!("{}초 뒤 자동으로 수락해요", AUTO_ACCEPT_DELAY.as_secs())
    } else {
        "클라이언트에서 수락해 주세요".to_owned()
    }
}

/// 화면에 보내는 matchmaking://ready-check
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReadyCheckEvent {
    pub state: String,
    pub player_response: String,
    /// 자동 수락 예정 시각(유닉스 ms). 자동 수락이 꺼졌으면 없음
    #[serde(skip_serializing_if = "Option::is_none")]
    pub auto_accept_at: Option<u64>,
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn check(state: &str, response: &str) -> ReadyCheck {
        ReadyCheck {
            state: state.into(),
            player_response: response.into(),
        }
    }

    #[test]
    fn 응답을_읽는다() {
        let value = json!({ "state": "InProgress", "playerResponse": "None", "timer": 3.5, "declinerIds": [] });
        assert_eq!(
            ReadyCheck::from_value(&value),
            Some(check("InProgress", "None"))
        );
        assert_eq!(ReadyCheck::from_value(&Value::Null), None);
        assert_eq!(ReadyCheck::from_value(&json!("x")), None);
    }

    #[test]
    fn 진행_중이고_응답_전이면_대기_중() {
        assert!(is_pending(&check("InProgress", "None")));
        assert!(!is_pending(&check("InProgress", "Accepted")));
        assert!(!is_pending(&check("InProgress", "Declined")));
        assert!(!is_pending(&check("Invalid", "None")));
        assert!(!is_pending(&check("EveryoneReady", "Accepted")));
    }

    #[test]
    fn 같은_수락_창은_한_번만_잡힘() {
        let mut tracker = ReadyCheckTracker::default();
        let pending = check("InProgress", "None");
        assert_eq!(
            tracker.observe(Some(&pending)),
            Observation {
                found: true,
                changed: true
            }
        );
        // 타이머만 바뀌는 업데이트
        assert_eq!(
            tracker.observe(Some(&pending)),
            Observation {
                found: false,
                changed: false
            }
        );
        assert_eq!(
            tracker.observe(Some(&check("InProgress", "Accepted"))),
            Observation {
                found: false,
                changed: true
            }
        );
    }

    #[test]
    fn 수락_창이_끝나면_다음_게임을_다시_잡는다() {
        let mut tracker = ReadyCheckTracker::default();
        let pending = check("InProgress", "None");
        tracker.observe(Some(&pending));
        assert_eq!(
            tracker.observe(None),
            Observation {
                found: false,
                changed: true
            }
        );
        assert_eq!(
            tracker.observe(Some(&pending)),
            Observation {
                found: true,
                changed: true
            }
        );

        tracker.observe(Some(&check("Invalid", "None")));
        assert!(tracker.observe(Some(&pending)).found);
    }

    #[test]
    fn 처음부터_없으면_바뀐_것_없음() {
        let mut tracker = ReadyCheckTracker::default();
        assert_eq!(
            tracker.observe(None),
            Observation {
                found: false,
                changed: false
            }
        );
    }

    #[test]
    fn 알림_본문() {
        assert_eq!(
            notification_body(AutoAccept { enabled: true }),
            "3초 뒤 자동으로 수락해요"
        );
        assert_eq!(
            notification_body(AutoAccept { enabled: false }),
            "클라이언트에서 수락해 주세요"
        );
    }
}
