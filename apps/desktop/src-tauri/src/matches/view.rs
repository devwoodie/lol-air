//! 화면에 보낼 전적 목록 한 줄과 경기 상세(10명).

use std::collections::HashMap;

use serde::Serialize;

use crate::runes::assets::AssetInfo;
use crate::runes::view::{RuneInfo, info};

use super::parse::{RawGame, RawParticipant};
use super::queue::queue_name;

/// 이 길이(초)보다 짧게 끝난 경기는 다시하기로 본다(조기 항복 표시가 없을 때)
const REMAKE_MAX_SECONDS: i64 = 240;

/// KDA 비율. 데스가 0 이면 "Perfect", 아니면 소수 둘째 자리
pub fn kda_label(kills: i64, deaths: i64, assists: i64) -> String {
    if deaths <= 0 {
        return "Perfect".to_owned();
    }
    format!("{:.2}", (kills + assists) as f64 / deaths as f64)
}

/// 분당 CS (소수 첫째 자리). 경기 시간이 0 이면 0
pub fn cs_per_minute(cs: i64, duration_sec: i64) -> f64 {
    if duration_sec <= 0 {
        return 0.0;
    }
    (cs as f64 * 60.0 / duration_sec as f64 * 10.0).round() / 10.0
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum MatchResult {
    Win,
    Loss,
    Remake,
}

/// 이름·아이콘 표 (클라이언트 언어 게임 데이터)
#[derive(Default)]
pub struct Lookups<'a> {
    pub champions: Option<&'a HashMap<i64, String>>,
    pub spells: Option<&'a HashMap<i64, AssetInfo>>,
    pub perks: Option<&'a HashMap<i64, AssetInfo>>,
    pub styles: Option<&'a HashMap<i64, AssetInfo>>,
    pub items: Option<&'a HashMap<i64, AssetInfo>>,
}

fn lookup(id: i64, map: Option<&HashMap<i64, AssetInfo>>) -> RuneInfo {
    match map {
        Some(map) => info(id, map),
        None => RuneInfo {
            id,
            name: String::new(),
            icon_url: None,
        },
    }
}

impl Lookups<'_> {
    /// 경기 상세에 쓰는 이름표(챔피언·아이템)를 다 받았는지
    fn detail_names_ready(&self) -> bool {
        self.champions.is_some() && self.items.is_some()
    }

    fn champion_name(&self, id: i64) -> String {
        self.champions
            .and_then(|names| names.get(&id).cloned())
            .unwrap_or_default()
    }

    /// 아이템 7칸. 0 은 빈 칸(None)
    fn items(&self, ids: [i64; 7]) -> Vec<Option<RuneInfo>> {
        ids.into_iter()
            .map(|id| (id > 0).then(|| lookup(id, self.items)))
            .collect()
    }

    fn optional(&self, id: i64, map: Option<&HashMap<i64, AssetInfo>>) -> Option<RuneInfo> {
        (id > 0).then(|| lookup(id, map))
    }
}

pub(crate) fn result_of(game: &RawGame, participant: &RawParticipant) -> MatchResult {
    if participant.stats.game_ended_in_early_surrender
        || (game.game_duration > 0 && game.game_duration < REMAKE_MAX_SECONDS)
    {
        MatchResult::Remake
    } else if participant.stats.win {
        MatchResult::Win
    } else {
        MatchResult::Loss
    }
}

/// 목록 한 줄 (내 기록)
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchSummary {
    pub game_id: i64,
    /// 검색 전적(match-v5)의 matchId. 내 전적(LCU)은 None
    pub match_id: Option<String>,
    /// 시작 시각 (ms)
    pub created_at: i64,
    pub duration_sec: i64,
    pub queue_id: i64,
    pub queue_name: String,
    pub result: MatchResult,
    pub champion_id: i64,
    pub champion_name: String,
    pub champion_level: i64,
    pub spells: Vec<RuneInfo>,
    pub keystone: Option<RuneInfo>,
    pub sub_style: Option<RuneInfo>,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
    pub kda: String,
    pub cs: i64,
    pub cs_per_minute: f64,
    pub items: Vec<Option<RuneInfo>>,
}

pub fn build_summary(
    game: &RawGame,
    my_puuid: Option<&str>,
    lookups: &Lookups,
) -> Option<MatchSummary> {
    let me = game.me(my_puuid)?;
    let stats = &me.stats;
    Some(MatchSummary {
        game_id: game.game_id,
        match_id: None,
        created_at: game.game_creation,
        duration_sec: game.game_duration,
        queue_id: game.queue_id,
        queue_name: queue_name(game.queue_id).to_owned(),
        result: result_of(game, me),
        champion_id: me.champion_id,
        champion_name: lookups.champion_name(me.champion_id),
        champion_level: stats.champ_level,
        spells: [me.spell1_id, me.spell2_id]
            .into_iter()
            .filter(|id| *id > 0)
            .map(|id| lookup(id, lookups.spells))
            .collect(),
        keystone: lookups.optional(stats.perk0, lookups.perks),
        sub_style: lookups.optional(stats.perk_sub_style, lookups.styles),
        kills: stats.kills,
        deaths: stats.deaths,
        assists: stats.assists,
        kda: kda_label(stats.kills, stats.deaths, stats.assists),
        cs: stats.cs(),
        cs_per_minute: cs_per_minute(stats.cs(), game.game_duration),
        items: lookups.items(stats.items()),
    })
}

/// 상세 표 한 줄
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerRow {
    pub name: String,
    pub tag: Option<String>,
    pub me: bool,
    pub champion_id: i64,
    pub champion_name: String,
    pub champion_level: i64,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
    pub kda: String,
    pub damage: i64,
    pub gold: i64,
    pub cs: i64,
    pub vision_score: i64,
    pub items: Vec<Option<RuneInfo>>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TeamView {
    pub team_id: i64,
    pub result: MatchResult,
    pub players: Vec<PlayerRow>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchDetail {
    pub game_id: i64,
    pub duration_sec: i64,
    pub queue_name: String,
    /// 그 판 챔피언 피해량 최대값 (막대 기준)
    pub max_damage: i64,
    /// 우리 팀 먼저
    pub teams: Vec<TeamView>,
    /// 이름표를 못 받아 이름이 비었으면 false. 화면이 다시 받는다
    pub names_ready: bool,
}

pub fn build_detail(game: &RawGame, my_puuid: Option<&str>, lookups: &Lookups) -> MatchDetail {
    let me = my_puuid.and_then(|puuid| {
        game.participants.iter().find(|p| {
            game.identity(p.participant_id)
                .and_then(|player| player.puuid.as_deref())
                == Some(puuid)
        })
    });
    let my_participant = me.map(|p| p.participant_id);
    let my_team = me.map(|p| p.team_id);

    let row = |p: &RawParticipant| {
        let (name, tag) = game
            .identity(p.participant_id)
            .map(|player| player.display_name())
            .unwrap_or_default();
        PlayerRow {
            name,
            tag,
            me: Some(p.participant_id) == my_participant,
            champion_id: p.champion_id,
            champion_name: lookups.champion_name(p.champion_id),
            champion_level: p.stats.champ_level,
            kills: p.stats.kills,
            deaths: p.stats.deaths,
            assists: p.stats.assists,
            kda: kda_label(p.stats.kills, p.stats.deaths, p.stats.assists),
            damage: p.stats.total_damage_dealt_to_champions,
            gold: p.stats.gold_earned,
            cs: p.stats.cs(),
            vision_score: p.stats.vision_score,
            items: lookups.items(p.stats.items()),
        }
    };

    let mut team_ids: Vec<i64> = game.participants.iter().map(|p| p.team_id).collect();
    team_ids.sort_unstable();
    team_ids.dedup();
    // 우리 팀 먼저 (내 칸을 모르면 팀 번호 순)
    team_ids.sort_by_key(|id| Some(*id) != my_team);

    let teams = team_ids
        .into_iter()
        .map(|team_id| {
            let members: Vec<&RawParticipant> = game
                .participants
                .iter()
                .filter(|p| p.team_id == team_id)
                .collect();
            let won = game
                .teams
                .iter()
                .find(|team| team.team_id == team_id)
                .map(|team| team.won())
                .unwrap_or_else(|| members.first().is_some_and(|p| p.stats.win));
            let result = match members.first() {
                Some(first) if result_of(game, first) == MatchResult::Remake => MatchResult::Remake,
                _ if won => MatchResult::Win,
                _ => MatchResult::Loss,
            };
            TeamView {
                team_id,
                result,
                players: members.into_iter().map(row).collect(),
            }
        })
        .collect();

    MatchDetail {
        game_id: game.game_id,
        duration_sec: game.game_duration,
        queue_name: queue_name(game.queue_id).to_owned(),
        max_damage: game
            .participants
            .iter()
            .map(|p| p.stats.total_damage_dealt_to_champions)
            .max()
            .unwrap_or(0),
        teams,
        names_ready: lookups.detail_names_ready(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::matches::parse::{parse_game, parse_games};
    use serde_json::json;

    #[test]
    fn kda_는_데스_0_이면_perfect() {
        assert_eq!(kda_label(9, 2, 11), "10.00");
        assert_eq!(kda_label(1, 3, 1), "0.67");
        assert_eq!(kda_label(5, 0, 3), "Perfect");
        assert_eq!(kda_label(0, 0, 0), "Perfect");
    }

    #[test]
    fn 분당_cs() {
        assert_eq!(cs_per_minute(231, 1690), 8.2);
        assert_eq!(cs_per_minute(0, 1800), 0.0);
        assert_eq!(cs_per_minute(100, 0), 0.0);
    }

    fn assets(entries: &[(i64, &str)]) -> HashMap<i64, AssetInfo> {
        entries
            .iter()
            .map(|(id, name)| {
                (
                    *id,
                    AssetInfo {
                        name: (*name).into(),
                        icon_url: Some(format!("https://cdn.test/{id}.png")),
                    },
                )
            })
            .collect()
    }

    fn list_game() -> serde_json::Value {
        json!({ "games": { "games": [{
            "gameId": 7001,
            "gameCreation": 1_767_000_000_000_i64,
            "gameDuration": 1690,
            "queueId": 420,
            "gameMode": "CLASSIC",
            "participants": [{
                "participantId": 1, "teamId": 100, "championId": 103, "spell1Id": 4, "spell2Id": 14,
                "stats": {
                    "win": true, "kills": 9, "deaths": 2, "assists": 11,
                    "totalMinionsKilled": 211, "neutralMinionsKilled": 20,
                    "item0": 6655, "item1": 0, "item2": 3020, "item3": 0, "item4": 0, "item5": 0, "item6": 3340,
                    "perk0": 8112, "perkSubStyle": 8200, "champLevel": 16
                }
            }],
            "participantIdentities": [{ "participantId": 1, "player": { "gameName": "나", "tagLine": "KR1", "puuid": "me" } }]
        }] } })
    }

    #[test]
    fn 목록_한_줄을_만든다() {
        let champions = HashMap::from([(103, "아리".to_owned())]);
        let spells = assets(&[(4, "점멸"), (14, "점화")]);
        let perks = assets(&[(8112, "감전")]);
        let styles = assets(&[(8200, "마법")]);
        let items = assets(&[(6655, "루덴의 메아리")]);
        let lookups = Lookups {
            champions: Some(&champions),
            spells: Some(&spells),
            perks: Some(&perks),
            styles: Some(&styles),
            items: Some(&items),
        };
        let game = &parse_games(&list_game())[0];
        let summary = build_summary(game, Some("me"), &lookups).unwrap();
        assert_eq!(summary.queue_name, "솔로 랭크");
        assert_eq!(summary.result, MatchResult::Win);
        assert_eq!(summary.champion_name, "아리");
        assert_eq!(summary.champion_level, 16);
        assert_eq!(
            summary
                .spells
                .iter()
                .map(|s| s.name.as_str())
                .collect::<Vec<_>>(),
            ["점멸", "점화"]
        );
        assert_eq!(summary.keystone.as_ref().unwrap().name, "감전");
        assert_eq!(summary.sub_style.as_ref().unwrap().name, "마법");
        assert_eq!((summary.kills, summary.deaths, summary.assists), (9, 2, 11));
        assert_eq!(summary.kda, "10.00");
        assert_eq!(summary.cs, 231);
        assert_eq!(summary.cs_per_minute, 8.2);
        assert_eq!(summary.items.len(), 7);
        assert_eq!(summary.items[0].as_ref().unwrap().name, "루덴의 메아리");
        assert!(summary.items[1].is_none());
        // 이름표에 없는 아이템도 id 로는 남긴다
        assert_eq!(summary.items[2].as_ref().unwrap().id, 3020);
        assert_eq!(
            serde_json::to_value(&summary).unwrap()["result"],
            json!("win")
        );
    }

    #[test]
    fn 이름표가_없어도_만든다() {
        let game = &parse_games(&list_game())[0];
        let summary = build_summary(game, None, &Lookups::default()).unwrap();
        assert_eq!(summary.champion_name, "");
        assert_eq!(summary.items[0].as_ref().unwrap().id, 6655);
    }

    #[test]
    fn 짧은_경기나_조기_항복은_다시하기() {
        let mut game = parse_games(&list_game()).remove(0);
        game.game_duration = 200;
        assert_eq!(
            build_summary(&game, None, &Lookups::default())
                .unwrap()
                .result,
            MatchResult::Remake
        );
        let mut game = parse_games(&list_game()).remove(0);
        game.participants[0].stats.game_ended_in_early_surrender = true;
        assert_eq!(
            build_summary(&game, None, &Lookups::default())
                .unwrap()
                .result,
            MatchResult::Remake
        );
    }

    fn detail_game() -> serde_json::Value {
        let participants: Vec<_> = (1..=10)
            .map(|id| {
                json!({
                    "participantId": id,
                    "teamId": if id <= 5 { 100 } else { 200 },
                    "championId": if id == 7 { 103 } else { id },
                    "stats": {
                        "win": id > 5, "kills": id, "deaths": 1, "assists": 2,
                        "totalMinionsKilled": 100, "neutralMinionsKilled": 5,
                        "totalDamageDealtToChampions": id * 1000, "goldEarned": 9000,
                        "visionScore": 20, "champLevel": 15, "item0": 6655
                    }
                })
            })
            .collect();
        let identities: Vec<_> = (1..=10)
            .map(|id| {
                // 둘 다 받는다: 짝수는 Riot ID, 홀수는 예전 소환사 이름
                let player = if id % 2 == 0 {
                    json!({ "gameName": format!("플레이어{id}"), "tagLine": "KR1", "puuid": format!("p{id}") })
                } else {
                    json!({ "summonerName": format!("소환사{id}"), "puuid": format!("p{id}") })
                };
                json!({ "participantId": id, "player": player })
            })
            .collect();
        json!({
            "gameId": 7001, "gameDuration": 1800, "queueId": 440,
            "participants": participants,
            "participantIdentities": identities,
            "teams": [{ "teamId": 100, "win": "Fail" }, { "teamId": 200, "win": "Win" }]
        })
    }

    #[test]
    fn 상세는_우리_팀_먼저_10명() {
        let game = parse_game(&detail_game()).unwrap();
        let champions = HashMap::from([(103, "아리".to_owned())]);
        let lookups = Lookups {
            champions: Some(&champions),
            ..Lookups::default()
        };
        let detail = build_detail(&game, Some("p7"), &lookups);
        assert_eq!(detail.queue_name, "자유 랭크");
        assert_eq!(detail.max_damage, 10_000);
        assert_eq!(detail.teams.len(), 2);
        let [ours, theirs] = detail.teams.as_slice() else {
            panic!("두 팀");
        };
        assert_eq!(ours.team_id, 200);
        assert_eq!(ours.result, MatchResult::Win);
        assert_eq!(theirs.result, MatchResult::Loss);
        assert_eq!(ours.players.len(), 5);
        let me = ours.players.iter().find(|p| p.me).unwrap();
        assert_eq!(me.champion_name, "아리");
        assert_eq!(me.name, "소환사7");
        assert_eq!(me.tag, None);
        let riot = &ours.players[0];
        assert_eq!(
            (riot.name.as_str(), riot.tag.as_deref()),
            ("플레이어6", Some("KR1"))
        );
        assert_eq!(riot.cs, 105);
        assert_eq!(riot.damage, 6000);
        assert_eq!(riot.gold, 9000);
        assert_eq!(riot.vision_score, 20);
        assert_eq!(riot.items[0].as_ref().unwrap().id, 6655);
        assert_eq!(theirs.players.iter().filter(|p| p.me).count(), 0);
    }

    #[test]
    fn 내_칸을_모르면_팀_번호_순() {
        let game = parse_game(&detail_game()).unwrap();
        let detail = build_detail(&game, None, &Lookups::default());
        assert_eq!(detail.teams[0].team_id, 100);
        assert!(detail.teams.iter().all(|t| t.players.iter().all(|p| !p.me)));
    }
}
