//! 자동 적용 판단: 내 챔피언을 확정했을 때, 같은 챔피언에는 한 번만.

/// 자동 적용할지. `applied_for` 는 이번 챔피언 선택에서 이미 자동 적용한 챔피언.
pub fn should_auto_apply(
    enabled: bool,
    champion_id: Option<i64>,
    locked: bool,
    applied_for: Option<i64>,
) -> bool {
    enabled && locked && champion_id.is_some() && champion_id != applied_for
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 확정했을_때만() {
        assert!(should_auto_apply(true, Some(103), true, None));
        assert!(!should_auto_apply(true, Some(103), false, None));
        assert!(!should_auto_apply(true, None, true, None));
    }

    #[test]
    fn 꺼져_있으면_안_한다() {
        assert!(!should_auto_apply(false, Some(103), true, None));
    }

    #[test]
    fn 같은_챔피언에는_한_번만_바꾸면_다시() {
        assert!(!should_auto_apply(true, Some(103), true, Some(103)));
        assert!(should_auto_apply(true, Some(134), true, Some(103)));
    }
}
