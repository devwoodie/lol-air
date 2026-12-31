//! LP 변화 판단과 알림 문구 (순수 함수). 게임 전 랭크와 끝난 뒤 랭크를 비교한다.

use serde_json::Value;

use crate::lcu::models::{QueueRank, RankedStats};

const TIERS: [(&str, &str); 10] = [
    ("IRON", "아이언"),
    ("BRONZE", "브론즈"),
    ("SILVER", "실버"),
    ("GOLD", "골드"),
    ("PLATINUM", "플래티넘"),
    ("EMERALD", "에메랄드"),
    ("DIAMOND", "다이아몬드"),
    ("MASTER", "마스터"),
    ("GRANDMASTER", "그랜드마스터"),
    ("CHALLENGER", "챌린저"),
];
/// 낮은 단계 → 높은 단계
const DIVISIONS: [&str; 4] = ["IV", "III", "II", "I"];
const APEX: [&str; 3] = ["MASTER", "GRANDMASTER", "CHALLENGER"];

/// 끝난 게임이 어느 랭크 큐였는지
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RankedQueue {
    Solo,
    Flex,
}

impl RankedQueue {
    fn label(self) -> &'static str {
        match self {
            Self::Solo => "솔로 랭크",
            Self::Flex => "자유 랭크",
        }
    }

    fn rank(self, stats: &RankedStats) -> Option<&QueueRank> {
        match self {
            Self::Solo => stats.solo.as_ref(),
            Self::Flex => stats.flex.as_ref(),
        }
    }
}

/// gameflow session 의 큐 → 랭크 큐. 랭크가 아니면 Ok(None), 모르면 Err(()) (둘 다 비교)
/// 필드(`gameData.queue.id`·`type`)는 확인 필요.
pub fn ranked_queue(session: &Value) -> Result<Option<RankedQueue>, ()> {
    let queue = session.pointer("/gameData/queue").ok_or(())?;
    let id = queue.get("id").and_then(Value::as_i64);
    let kind = queue.get("type").and_then(Value::as_str);
    match (id, kind) {
        (Some(420), _) | (_, Some("RANKED_SOLO_5x5")) => Ok(Some(RankedQueue::Solo)),
        (Some(440), _) | (_, Some("RANKED_FLEX_SR")) => Ok(Some(RankedQueue::Flex)),
        (Some(id), _) if id > 0 => Ok(None),
        (_, Some(kind)) if !kind.is_empty() => Ok(None),
        _ => Err(()),
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum LpChange {
    /// LP 가 오르거나 내림 (같은 티어·단계)
    Points {
        delta: i64,
        after: QueueRank,
    },
    Promoted {
        after: QueueRank,
    },
    Demoted {
        after: QueueRank,
    },
}

fn tier_index(tier: &str) -> Option<usize> {
    TIERS.iter().position(|(code, _)| *code == tier)
}

/// 비교용 순위 값. 배치 전이거나 모르는 티어면 None
fn rank_value(rank: &QueueRank) -> Option<usize> {
    let tier = rank.tier.as_deref()?;
    let index = tier_index(tier)?;
    let division = if APEX.contains(&tier) {
        0
    } else {
        DIVISIONS
            .iter()
            .position(|d| Some(*d) == rank.division.as_deref())?
    };
    Some(index * DIVISIONS.len() + division)
}

/// 끝난 뒤 값이 게임 전과 달라졌는지 (랭크가 늦게 갱신되는 동안은 false)
pub fn has_updated(before: &QueueRank, after: &QueueRank) -> bool {
    before != after
}

/// 게임 전·후 비교. 배치 중(앞뒤 어느 쪽이든 티어 없음)이거나 바뀐 게 없으면 None
pub fn compare(before: &QueueRank, after: &QueueRank) -> Option<LpChange> {
    let (from, to) = (rank_value(before)?, rank_value(after)?);
    let after = after.clone();
    if to > from {
        return Some(LpChange::Promoted { after });
    }
    if to < from {
        return Some(LpChange::Demoted { after });
    }
    let delta = after.league_points - before.league_points;
    (delta != 0).then_some(LpChange::Points { delta, after })
}

/// "에메랄드 II", 마스터 이상은 단계 없이 "마스터"
fn rank_label(rank: &QueueRank) -> String {
    let tier = rank.tier.as_deref().unwrap_or_default();
    let name = TIERS
        .iter()
        .find(|(code, _)| *code == tier)
        .map_or(tier, |(_, name)| name);
    match rank.division.as_deref().filter(|_| !APEX.contains(&tier)) {
        Some(division) => format!("{name} {division}"),
        None => name.to_owned(),
    }
}

/// 알림 (제목, 본문). 빼기는 "−"(U+2212)
pub fn notification(queue: RankedQueue, change: &LpChange) -> (String, String) {
    let body = match change {
        LpChange::Points { delta, after } => {
            let sign = if *delta > 0 { "+" } else { "−" };
            format!(
                "{sign}{} LP · {} {} LP",
                delta.abs(),
                rank_label(after),
                after.league_points
            )
        }
        LpChange::Promoted { after } => format!("{} 승급!", rank_label(after)),
        LpChange::Demoted { after } => format!("{}로 내려갔어요", rank_label(after)),
    };
    (queue.label().to_owned(), body)
}

/// 다시 확인한 결과
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Recheck {
    /// 아직 갱신 전, 조금 뒤 다시
    Wait,
    /// 갱신됨: 알릴 문구(배치 중·변화 없음이면 None)
    Done(Option<(String, String)>),
}

/// 게임 전·지금 랭크로 다음 할 일. queue 를 모르면 솔로·자유 중 바뀐 쪽
pub fn recheck(before: &RankedStats, now: &RankedStats, queue: Option<RankedQueue>) -> Recheck {
    let queues: &[RankedQueue] = match queue {
        Some(RankedQueue::Solo) => &[RankedQueue::Solo],
        Some(RankedQueue::Flex) => &[RankedQueue::Flex],
        None => &[RankedQueue::Solo, RankedQueue::Flex],
    };
    let updated = queues.iter().find_map(|queue| {
        let (b, n) = (queue.rank(before)?, queue.rank(now)?);
        has_updated(b, n).then_some((*queue, b, n))
    });
    match updated {
        None => Recheck::Wait,
        Some((queue, b, n)) => {
            Recheck::Done(compare(b, n).map(|change| notification(queue, &change)))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn rank(tier: &str, division: &str, lp: i64, wins: i64, losses: i64) -> QueueRank {
        QueueRank {
            tier: (!tier.is_empty()).then(|| tier.to_owned()),
            division: (!division.is_empty()).then(|| division.to_owned()),
            league_points: lp,
            wins,
            losses,
        }
    }

    fn solo(rank: QueueRank) -> RankedStats {
        RankedStats {
            solo: Some(rank),
            flex: None,
        }
    }

    #[test]
    fn 오르고_내린_lp() {
        let before = rank("EMERALD", "II", 54, 120, 98);
        let won = compare(&before, &rank("EMERALD", "II", 72, 121, 98)).unwrap();
        assert_eq!(
            notification(RankedQueue::Solo, &won),
            ("솔로 랭크".into(), "+18 LP · 에메랄드 II 72 LP".into())
        );
        let lost = compare(&before, &rank("EMERALD", "II", 38, 120, 99)).unwrap();
        assert_eq!(
            notification(RankedQueue::Flex, &lost).1,
            "−16 LP · 에메랄드 II 38 LP"
        );
        assert_eq!(notification(RankedQueue::Flex, &lost).0, "자유 랭크");
    }

    #[test]
    fn 승급과_강등() {
        let promoted = compare(
            &rank("EMERALD", "II", 95, 1, 0),
            &rank("EMERALD", "I", 13, 2, 0),
        );
        assert_eq!(
            notification(RankedQueue::Solo, &promoted.unwrap()).1,
            "에메랄드 I 승급!"
        );
        let tier_up = compare(
            &rank("EMERALD", "I", 90, 1, 0),
            &rank("DIAMOND", "IV", 0, 2, 0),
        );
        assert_eq!(
            notification(RankedQueue::Solo, &tier_up.unwrap()).1,
            "다이아몬드 IV 승급!"
        );
        let demoted = compare(
            &rank("DIAMOND", "III", 0, 1, 0),
            &rank("DIAMOND", "IV", 75, 1, 1),
        );
        assert_eq!(
            notification(RankedQueue::Solo, &demoted.unwrap()).1,
            "다이아몬드 IV로 내려갔어요"
        );
        let to_master = compare(
            &rank("DIAMOND", "I", 99, 1, 0),
            &rank("MASTER", "I", 0, 2, 0),
        );
        assert_eq!(
            notification(RankedQueue::Solo, &to_master.unwrap()).1,
            "마스터 승급!"
        );
        let in_master = compare(
            &rank("MASTER", "I", 150, 1, 0),
            &rank("MASTER", "I", 170, 2, 0),
        );
        assert_eq!(
            notification(RankedQueue::Solo, &in_master.unwrap()).1,
            "+20 LP · 마스터 170 LP"
        );
    }

    #[test]
    fn 배치_중이거나_변화가_없으면_알리지_않는다() {
        assert_eq!(
            compare(&rank("", "", 0, 3, 1), &rank("", "", 0, 4, 1)),
            None
        );
        // 배치가 끝나 처음 티어를 받은 경우도 생략
        assert_eq!(
            compare(&rank("", "", 0, 4, 1), &rank("GOLD", "IV", 0, 5, 1)),
            None
        );
        assert_eq!(
            compare(&rank("GOLD", "I", 50, 1, 1), &rank("GOLD", "I", 50, 2, 1)),
            None
        );
    }

    #[test]
    fn 갱신_전이면_기다리고_바뀌면_끝() {
        let before = solo(rank("EMERALD", "II", 54, 120, 98));
        assert_eq!(
            recheck(&before, &before, Some(RankedQueue::Solo)),
            Recheck::Wait
        );
        let after = solo(rank("EMERALD", "II", 72, 121, 98));
        assert_eq!(
            recheck(&before, &after, Some(RankedQueue::Solo)),
            Recheck::Done(Some((
                "솔로 랭크".into(),
                "+18 LP · 에메랄드 II 72 LP".into()
            )))
        );
        // 큐를 모르면 바뀐 쪽 (자유 랭크)
        let both = RankedStats {
            solo: Some(rank("EMERALD", "II", 54, 120, 98)),
            flex: Some(rank("GOLD", "I", 10, 5, 5)),
        };
        let flex_won = RankedStats {
            flex: Some(rank("GOLD", "I", 30, 6, 5)),
            ..both.clone()
        };
        assert_eq!(
            recheck(&both, &flex_won, None),
            Recheck::Done(Some(("자유 랭크".into(), "+20 LP · 골드 I 30 LP".into())))
        );
        // 배치 중 갱신: 끝내되 알림 없음
        let placement = solo(rank("", "", 0, 3, 1));
        assert_eq!(
            recheck(
                &placement,
                &solo(rank("", "", 0, 4, 1)),
                Some(RankedQueue::Solo)
            ),
            Recheck::Done(None)
        );
    }

    #[test]
    fn 세션의_큐() {
        let session = |queue: Value| json!({ "gameData": { "queue": queue } });
        assert_eq!(
            ranked_queue(&session(json!({ "id": 420 }))),
            Ok(Some(RankedQueue::Solo))
        );
        assert_eq!(
            ranked_queue(&session(json!({ "type": "RANKED_FLEX_SR" }))),
            Ok(Some(RankedQueue::Flex))
        );
        assert_eq!(
            ranked_queue(&session(json!({ "id": 450, "type": "ARAM_UNRANKED_5x5" }))),
            Ok(None)
        );
        assert_eq!(ranked_queue(&json!({})), Err(()));
        assert_eq!(ranked_queue(&session(json!({}))), Err(()));
    }
}
