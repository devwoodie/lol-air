//! 큐 id → 한국어 이름. 확실하지 않은 id 는 "기타".

use crate::game_mode::is_mayhem;

pub fn queue_name(queue_id: i64) -> &'static str {
    match queue_id {
        420 => "솔로 랭크",
        440 => "자유 랭크",
        400 => "일반(드래프트)",
        430 => "일반(블라인드)",
        // 480 은 지금의 빠른 대전(Swiftplay), 490 은 예전 빠른 대전(Quickplay)
        480 | 490 => "빠른 대전",
        450 => "칼바람 나락",
        1700 | 1710 => "아레나",
        1900 => "URF",
        id if is_mayhem(Some(id), None) => "아수라장",
        _ => "기타",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 알려진_큐는_한국어_이름() {
        assert_eq!(queue_name(420), "솔로 랭크");
        assert_eq!(queue_name(440), "자유 랭크");
        assert_eq!(queue_name(400), "일반(드래프트)");
        assert_eq!(queue_name(430), "일반(블라인드)");
        assert_eq!(queue_name(480), "빠른 대전");
        assert_eq!(queue_name(490), "빠른 대전");
        assert_eq!(queue_name(450), "칼바람 나락");
        assert_eq!(queue_name(2400), "아수라장");
        assert_eq!(queue_name(2450), "아수라장");
        assert_eq!(queue_name(1700), "아레나");
        assert_eq!(queue_name(1710), "아레나");
        assert_eq!(queue_name(1900), "URF");
    }

    #[test]
    fn 모르는_큐는_기타() {
        assert_eq!(queue_name(0), "기타");
        assert_eq!(queue_name(-1), "기타");
        assert_eq!(queue_name(9999), "기타");
    }
}
