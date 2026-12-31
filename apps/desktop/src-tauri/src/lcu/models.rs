//! LCU 응답에서 화면에 필요한 필드만 꺼낸다.
//! 엔드포인트·필드는 공식 문서가 없어 실제 클라이언트로 확인 필요. 없는 필드는 관대하게 받는다.

use serde::{Deserialize, Serialize};
use serde_json::Value;

/// `GET /lol-summoner/v1/current-summoner` 에서 쓰는 값
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Summoner {
    pub game_name: String,
    pub tag_line: String,
    pub profile_icon_id: i64,
    pub summoner_level: i64,
    pub puuid: String,
}

/// 큐 하나의 랭크. 배치 전이면 tier 가 None.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QueueRank {
    pub tier: Option<String>,
    pub division: Option<String>,
    pub league_points: i64,
    pub wins: i64,
    pub losses: i64,
}

/// `GET /lol-ranked/v1/current-ranked-stats` 에서 솔로·자유 랭크만
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RankedStats {
    pub solo: Option<QueueRank>,
    pub flex: Option<QueueRank>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawSummoner {
    game_name: Option<String>,
    tag_line: Option<String>,
    profile_icon_id: Option<i64>,
    summoner_level: Option<i64>,
    puuid: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawQueue {
    tier: Option<String>,
    division: Option<String>,
    league_points: Option<i64>,
    wins: Option<i64>,
    losses: Option<i64>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawRankedStats {
    queue_map: std::collections::HashMap<String, RawQueue>,
}

const SOLO_QUEUE: &str = "RANKED_SOLO_5x5";
const FLEX_QUEUE: &str = "RANKED_FLEX_SR";

pub fn parse_summoner(value: Value) -> Result<Summoner, serde_json::Error> {
    let raw: RawSummoner = serde_json::from_value(value)?;
    Ok(Summoner {
        game_name: raw.game_name.unwrap_or_default(),
        tag_line: raw.tag_line.unwrap_or_default(),
        profile_icon_id: raw.profile_icon_id.unwrap_or_default(),
        summoner_level: raw.summoner_level.unwrap_or_default(),
        puuid: raw.puuid.unwrap_or_default(),
    })
}

pub fn parse_ranked_stats(value: Value) -> Result<RankedStats, serde_json::Error> {
    let mut raw: RawRankedStats = serde_json::from_value(value)?;
    Ok(RankedStats {
        solo: raw.queue_map.remove(SOLO_QUEUE).map(to_queue_rank),
        flex: raw.queue_map.remove(FLEX_QUEUE).map(to_queue_rank),
    })
}

/// "NONE"·"" 티어와 "NA"·"" 단계는 배치 전으로 본다.
fn to_queue_rank(raw: RawQueue) -> QueueRank {
    let tier = raw.tier.filter(|t| !t.is_empty() && t != "NONE");
    let division = raw
        .division
        .filter(|d| tier.is_some() && !d.is_empty() && d != "NA");
    QueueRank {
        tier,
        division,
        league_points: raw.league_points.unwrap_or_default(),
        wins: raw.wins.unwrap_or_default(),
        losses: raw.losses.unwrap_or_default(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn 소환사에서_필요한_필드만_꺼낸다() {
        let value = json!({
            "accountId": 1,
            "gameName": "Hide on bush",
            "tagLine": "KR1",
            "profileIconId": 6,
            "summonerLevel": 712,
            "puuid": "puuid-1",
            "xpSinceLastLevel": 10
        });
        assert_eq!(
            parse_summoner(value).unwrap(),
            Summoner {
                game_name: "Hide on bush".into(),
                tag_line: "KR1".into(),
                profile_icon_id: 6,
                summoner_level: 712,
                puuid: "puuid-1".into(),
            }
        );
    }

    #[test]
    fn 소환사_필드가_빠져도_기본값으로_받는다() {
        let summoner = parse_summoner(json!({ "gameName": "a" })).unwrap();
        assert_eq!(summoner.tag_line, "");
        assert_eq!(summoner.profile_icon_id, 0);
        assert_eq!(summoner.summoner_level, 0);
    }

    #[test]
    fn 솔로와_자유_랭크를_꺼낸다() {
        let value = json!({
            "queueMap": {
                "RANKED_SOLO_5x5": { "tier": "GOLD", "division": "II", "leaguePoints": 45, "wins": 12, "losses": 10 },
                "RANKED_FLEX_SR": { "tier": "NONE", "division": "NA", "leaguePoints": 0, "wins": 0, "losses": 0 },
                "RANKED_TFT": { "tier": "IRON" }
            }
        });
        assert_eq!(
            parse_ranked_stats(value).unwrap(),
            RankedStats {
                solo: Some(QueueRank {
                    tier: Some("GOLD".into()),
                    division: Some("II".into()),
                    league_points: 45,
                    wins: 12,
                    losses: 10,
                }),
                flex: Some(QueueRank {
                    tier: None,
                    division: None,
                    league_points: 0,
                    wins: 0,
                    losses: 0,
                }),
            }
        );
    }

    #[test]
    fn 빈_티어는_배치_전으로_본다() {
        let value = json!({ "queueMap": { "RANKED_SOLO_5x5": { "tier": "", "division": "" } } });
        let solo = parse_ranked_stats(value).unwrap().solo.unwrap();
        assert_eq!(solo.tier, None);
        assert_eq!(solo.division, None);
    }

    #[test]
    fn 큐가_없으면_none() {
        assert_eq!(
            parse_ranked_stats(json!({})).unwrap(),
            RankedStats {
                solo: None,
                flex: None
            }
        );
    }
}
