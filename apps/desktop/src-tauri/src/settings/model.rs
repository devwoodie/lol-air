//! 앱 설정 모델과 부분 갱신. 저장은 store.rs.

use std::time::Duration;

use serde::{Deserialize, Serialize};
use thiserror::Error;

/// 자동 수락까지 기다리는 시간. 제품 결정으로 고정(사용자가 고르지 않음).
pub const AUTO_ACCEPT_DELAY: Duration = Duration::from_secs(3);

/// 저장 파일은 모르는 필드를 무시하고 읽는다(예전 `delaySec` 등).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutoAccept {
    pub enabled: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchFoundNotify {
    pub enabled: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuneAutoApply {
    pub enabled: bool,
}

impl Default for RuneAutoApply {
    fn default() -> Self {
        Self { enabled: true }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub auto_accept: AutoAccept,
    pub match_found_notify: MatchFoundNotify,
    /// 예전 파일에 없으면 기본값(켜짐)
    #[serde(default)]
    pub rune_auto_apply: RuneAutoApply,
}

impl Default for Settings {
    /// 자동 수락은 기본 꺼짐, 게임 잡힘 알림은 기본 켜짐
    fn default() -> Self {
        Self {
            auto_accept: AutoAccept { enabled: false },
            match_found_notify: MatchFoundNotify { enabled: true },
            rune_auto_apply: RuneAutoApply::default(),
        }
    }
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AutoAcceptPatch {
    pub enabled: Option<bool>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct MatchFoundNotifyPatch {
    pub enabled: Option<bool>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RuneAutoApplyPatch {
    pub enabled: Option<bool>,
}

/// 화면에서 보내는 부분 갱신. 빠진 값은 그대로 둔다.
/// 화면이 보내는 값이라 모르는 필드(예전 `delaySec` 포함)는 거부해서 잘못된 호출을 바로 드러낸다.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SettingsPatch {
    pub auto_accept: Option<AutoAcceptPatch>,
    pub match_found_notify: Option<MatchFoundNotifyPatch>,
    pub rune_auto_apply: Option<RuneAutoApplyPatch>,
}

#[derive(Debug, Error, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", content = "message", rename_all = "camelCase")]
pub enum SettingsError {
    #[error("설정을 저장하지 못했습니다: {0}")]
    Save(String),
}

pub fn apply_patch(current: Settings, patch: SettingsPatch) -> Settings {
    Settings {
        auto_accept: AutoAccept {
            enabled: patch
                .auto_accept
                .and_then(|change| change.enabled)
                .unwrap_or(current.auto_accept.enabled),
        },
        match_found_notify: MatchFoundNotify {
            enabled: patch
                .match_found_notify
                .and_then(|change| change.enabled)
                .unwrap_or(current.match_found_notify.enabled),
        },
        rune_auto_apply: RuneAutoApply {
            enabled: patch
                .rune_auto_apply
                .and_then(|change| change.enabled)
                .unwrap_or(current.rune_auto_apply.enabled),
        },
    }
}

/// 저장된 값을 읽는다. 모양이 틀리면 기본값, 모르는 필드는 무시.
pub fn from_stored(value: Option<serde_json::Value>) -> Settings {
    value
        .and_then(|value| serde_json::from_value::<Settings>(value).ok())
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn patch(value: serde_json::Value) -> SettingsPatch {
        serde_json::from_value(value).unwrap()
    }

    #[test]
    fn 기본값은_자동_수락_꺼짐_알림_켜짐() {
        let settings = Settings::default();
        assert!(!settings.auto_accept.enabled);
        assert!(settings.match_found_notify.enabled);
    }

    #[test]
    fn 자동_수락은_3초() {
        assert_eq!(AUTO_ACCEPT_DELAY, Duration::from_secs(3));
    }

    #[test]
    fn 부분_갱신은_준_값만_바꾼다() {
        let next = apply_patch(
            Settings::default(),
            patch(json!({ "autoAccept": { "enabled": true } })),
        );
        assert!(next.auto_accept.enabled);
        assert!(next.match_found_notify.enabled);

        let next = apply_patch(
            next,
            patch(json!({ "matchFoundNotify": { "enabled": false } })),
        );
        assert!(next.auto_accept.enabled);
        assert!(!next.match_found_notify.enabled);
    }

    #[test]
    fn 화면이_보내는_갱신의_모르는_필드는_거부() {
        assert!(serde_json::from_value::<SettingsPatch>(json!({ "runes": true })).is_err());
        assert!(
            serde_json::from_value::<SettingsPatch>(json!({ "autoAccept": { "delaySec": 2 } }))
                .is_err()
        );
    }

    #[test]
    fn 저장값이_없거나_틀리면_기본값() {
        assert_eq!(from_stored(None), Settings::default());
        assert_eq!(from_stored(Some(json!("broken"))), Settings::default());
        assert_eq!(
            from_stored(Some(json!({ "autoAccept": {} }))),
            Settings::default()
        );
    }

    #[test]
    fn 저장값을_읽는다() {
        let stored =
            json!({ "autoAccept": { "enabled": true }, "matchFoundNotify": { "enabled": false } });
        let settings = from_stored(Some(stored));
        assert!(settings.auto_accept.enabled);
        assert!(!settings.match_found_notify.enabled);
    }

    #[test]
    fn 예전_저장_파일의_delay_sec_는_무시하고_읽는다() {
        for delay in [json!(0), json!(2), json!(9), json!("x")] {
            let stored = json!({
                "autoAccept": { "enabled": true, "delaySec": delay },
                "matchFoundNotify": { "enabled": false }
            });
            let settings = from_stored(Some(stored));
            assert!(settings.auto_accept.enabled);
            assert!(!settings.match_found_notify.enabled);
        }
    }

    #[test]
    fn 저장하면_delay_sec_가_없다() {
        let value = serde_json::to_value(Settings::default()).unwrap();
        assert_eq!(
            value,
            json!({
                "autoAccept": { "enabled": false },
                "matchFoundNotify": { "enabled": true },
                "runeAutoApply": { "enabled": true }
            })
        );
    }

    #[test]
    fn 룬_자동_적용은_기본_켜짐() {
        assert!(Settings::default().rune_auto_apply.enabled);
    }

    #[test]
    fn 룬_자동_적용이_없는_예전_파일은_켜짐으로_읽는다() {
        let stored = json!({
            "autoAccept": { "enabled": true, "delaySec": 2 },
            "matchFoundNotify": { "enabled": false }
        });
        let settings = from_stored(Some(stored));
        assert!(settings.auto_accept.enabled);
        assert!(!settings.match_found_notify.enabled);
        assert!(settings.rune_auto_apply.enabled);
    }

    #[test]
    fn 룬_자동_적용을_끈다() {
        let next = apply_patch(
            Settings::default(),
            patch(json!({ "runeAutoApply": { "enabled": false } })),
        );
        assert!(!next.rune_auto_apply.enabled);
        assert!(next.match_found_notify.enabled);
    }
}
