//! 검색 경기(서버가 줄인 match-v5) → 내 전적과 같은 화면 모양(MatchSummary·MatchDetail).
//! LCU 전적 모양(RawGame)으로 옮겨 같은 함수(build_summary·build_detail)를 쓴다.

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::matches::parse::{RawGame, RawIdentity, RawParticipant, RawPlayer, RawStats, RawTeam};
use crate::matches::view::{Lookups, MatchDetail, MatchSummary, build_detail, build_summary};

#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SearchParticipant {
    pub puuid: String,
    pub game_name: String,
    pub tag_line: String,
    pub team_id: i64,
    pub win: bool,
    pub remake: bool,
    pub champion_id: i64,
    pub champ_level: i64,
    pub spell1_id: i64,
    pub spell2_id: i64,
    pub keystone_id: i64,
    pub sub_style_id: i64,
    pub items: Vec<i64>,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
    pub cs: i64,
    pub gold: i64,
    pub damage: i64,
    pub vision_score: i64,
}

#[derive(Debug, Clone, PartialEq, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SearchTeam {
    pub team_id: i64,
    pub win: bool,
}

/// GET /api/match/{matchId} 응답 (packages/shared SearchMatchSchema 와 같은 모양).
/// 필드가 빠져 있어도 기본값으로 읽는다 (예전에 저장한 캐시·서버 모양 변화 대비)
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchMatch {
    /// matchId·participants 가 없으면 우리 서버 응답이 아니다
    pub match_id: String,
    #[serde(default)]
    pub started_at: i64,
    #[serde(default)]
    pub duration_sec: i64,
    #[serde(default)]
    pub queue_id: i64,
    #[serde(default)]
    pub teams: Vec<SearchTeam>,
    pub participants: Vec<SearchParticipant>,
}

/// `KR_7412000000` → 7412000000 (모르면 0)
fn game_id(match_id: &str) -> i64 {
    match_id
        .rsplit_once('_')
        .and_then(|(_, number)| number.parse().ok())
        .unwrap_or(0)
}

fn item(items: &[i64], index: usize) -> i64 {
    items.get(index).copied().unwrap_or(0)
}

fn to_raw(game: &SearchMatch) -> RawGame {
    let participants = game
        .participants
        .iter()
        .enumerate()
        .map(|(index, p)| RawParticipant {
            participant_id: index as i64 + 1,
            team_id: p.team_id,
            champion_id: p.champion_id,
            spell1_id: p.spell1_id,
            spell2_id: p.spell2_id,
            stats: RawStats {
                win: p.win,
                kills: p.kills,
                deaths: p.deaths,
                assists: p.assists,
                total_minions_killed: p.cs,
                item0: item(&p.items, 0),
                item1: item(&p.items, 1),
                item2: item(&p.items, 2),
                item3: item(&p.items, 3),
                item4: item(&p.items, 4),
                item5: item(&p.items, 5),
                item6: item(&p.items, 6),
                perk0: p.keystone_id,
                perk_sub_style: p.sub_style_id,
                champ_level: p.champ_level,
                total_damage_dealt_to_champions: p.damage,
                gold_earned: p.gold,
                vision_score: p.vision_score,
                game_ended_in_early_surrender: p.remake,
                ..RawStats::default()
            },
        })
        .collect();
    let participant_identities = game
        .participants
        .iter()
        .enumerate()
        .map(|(index, p)| RawIdentity {
            participant_id: index as i64 + 1,
            player: RawPlayer {
                game_name: Some(p.game_name.clone()),
                tag_line: Some(p.tag_line.clone()),
                summoner_name: None,
                puuid: Some(p.puuid.clone()),
            },
        })
        .collect();
    RawGame {
        game_id: game_id(&game.match_id),
        game_creation: game.started_at,
        game_duration: game.duration_sec,
        queue_id: game.queue_id,
        game_mode: String::new(),
        participants,
        participant_identities,
        teams: game
            .teams
            .iter()
            .map(|team| RawTeam {
                team_id: team.team_id,
                win: Value::Bool(team.win),
            })
            .collect(),
    }
}

/// 검색한 소환사(puuid)의 한 줄. 그 사람이 경기에 없으면 None
pub fn summary(game: &SearchMatch, puuid: &str, lookups: &Lookups) -> Option<MatchSummary> {
    if !game.participants.iter().any(|p| p.puuid == puuid) {
        return None;
    }
    build_summary(&to_raw(game), Some(puuid), lookups).map(|summary| MatchSummary {
        match_id: Some(game.match_id.clone()),
        ..summary
    })
}

/// 상세 (검색한 소환사 팀 먼저, 그 줄 강조)
pub fn detail(game: &SearchMatch, puuid: &str, lookups: &Lookups) -> MatchDetail {
    build_detail(&to_raw(game), Some(puuid), lookups)
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use crate::matches::view::MatchResult;

    pub fn search_match(match_id: &str, me: &str) -> SearchMatch {
        let participants = (0..10)
            .map(|index| SearchParticipant {
                puuid: if index == 6 {
                    me.to_owned()
                } else {
                    format!("other-{index}")
                },
                game_name: format!("플레이어{index}"),
                tag_line: if index % 2 == 0 {
                    "KR1".into()
                } else {
                    String::new()
                },
                team_id: if index < 5 { 100 } else { 200 },
                win: index >= 5,
                remake: false,
                champion_id: 100 + index,
                champ_level: 15,
                spell1_id: 4,
                spell2_id: 14,
                keystone_id: 8112,
                sub_style_id: 8200,
                items: vec![6655, 0, 3020, 0, 0, 0, 3340],
                kills: index,
                deaths: 2,
                assists: 3,
                cs: 200,
                gold: 11000,
                damage: index * 1000,
                vision_score: 20,
            })
            .collect();
        SearchMatch {
            match_id: match_id.to_owned(),
            started_at: 1_767_000_000_000,
            duration_sec: 1690,
            queue_id: 420,
            teams: vec![
                SearchTeam {
                    team_id: 100,
                    win: false,
                },
                SearchTeam {
                    team_id: 200,
                    win: true,
                },
            ],
            participants,
        }
    }

    #[test]
    fn 검색한_사람의_한_줄() {
        let game = search_match("KR_7412000000", "me");
        let row = summary(&game, "me", &Lookups::default()).unwrap();
        assert_eq!(row.match_id.as_deref(), Some("KR_7412000000"));
        assert_eq!(row.game_id, 7_412_000_000);
        assert_eq!(row.champion_id, 106);
        assert_eq!(row.result, MatchResult::Win);
        assert_eq!(row.queue_name, "솔로 랭크");
        assert_eq!((row.kills, row.deaths, row.assists), (6, 2, 3));
        assert_eq!(row.kda, "4.50");
        assert_eq!(row.cs, 200);
        assert_eq!(row.cs_per_minute, 7.1);
        assert_eq!(row.items[0].as_ref().unwrap().id, 6655);
        assert!(row.items[1].is_none());
        assert_eq!(row.keystone.as_ref().unwrap().id, 8112);
        assert_eq!(row.sub_style.as_ref().unwrap().id, 8200);
        assert_eq!(row.spells.len(), 2);
    }

    #[test]
    fn 그_사람이_없는_경기는_none() {
        let game = search_match("KR_1", "me");
        assert!(summary(&game, "nobody", &Lookups::default()).is_none());
    }

    #[test]
    fn 상세는_검색한_사람_팀_먼저() {
        let game = search_match("KR_1", "me");
        let view = detail(&game, "me", &Lookups::default());
        assert_eq!(view.teams[0].team_id, 200);
        assert_eq!(view.teams[0].result, MatchResult::Win);
        let me = view.teams[0].players.iter().find(|p| p.me).unwrap();
        assert_eq!(me.name, "플레이어6");
        assert_eq!(me.tag.as_deref(), Some("KR1"));
        // 태그가 빈 사람은 태그 없음
        assert_eq!(view.teams[0].players[0].tag, None);
        assert_eq!(view.max_damage, 9000);
    }

    const SWIFTPLAY: &str =
        include_str!("../../../../../packages/shared/fixtures/search-match-swiftplay.json");
    const ARENA: &str =
        include_str!("../../../../../packages/shared/fixtures/search-match-arena.json");
    /// 픽스처에서 검색한 사람의 puuid (78자, 뒤를 0 으로 채움)
    fn fixture_me() -> String {
        format!("{:0<78}", "fixture-me")
    }

    #[test]
    fn 실제_응답_빠른_대전_큰_아이템_id() {
        let game: SearchMatch = serde_json::from_str(SWIFTPLAY).unwrap();
        assert_eq!(game.queue_id, 480);
        let row = summary(&game, &fixture_me(), &Lookups::default()).unwrap();
        assert_eq!(row.queue_name, "빠른 대전");
        assert_eq!(row.items.len(), 7);
        let view = detail(&game, &fixture_me(), &Lookups::default());
        // 이름표에 없는 큰 id(특수 모드 아이템)도 상세 표에 id 로 남는다
        assert!(
            view.teams
                .iter()
                .flat_map(|t| &t.players)
                .flat_map(|p| p.items.iter().flatten())
                .any(|item| item.id > 300_000)
        );
        assert_eq!(
            view.teams.iter().map(|t| t.players.len()).sum::<usize>(),
            10
        );
        assert!(view.teams[0].players.iter().any(|p| p.me));
    }

    #[test]
    fn 실제_응답_아레나_18명() {
        let game: SearchMatch = serde_json::from_str(ARENA).unwrap();
        assert_eq!(game.participants.len(), 18);
        let row = summary(&game, &fixture_me(), &Lookups::default()).unwrap();
        assert_eq!(row.match_id.as_deref(), Some("KR_1000000002"));
        let view = detail(&game, &fixture_me(), &Lookups::default());
        assert_eq!(
            view.teams.iter().map(|t| t.players.len()).sum::<usize>(),
            18
        );
        assert_eq!(
            view.teams
                .iter()
                .flat_map(|t| &t.players)
                .filter(|p| p.me)
                .count(),
            1
        );
    }

    #[test]
    fn 빠진_필드는_기본값() {
        let game: SearchMatch = serde_json::from_value(serde_json::json!({
            "matchId": "KR_1",
            "participants": [{ "puuid": "me", "championId": 1 }]
        }))
        .unwrap();
        assert_eq!(game.teams, []);
        let row = summary(&game, "me", &Lookups::default()).unwrap();
        assert_eq!(row.items.iter().filter(|i| i.is_none()).count(), 7);
        assert_eq!(row.queue_name, "기타");
    }

    #[test]
    fn 다시하기() {
        let mut game = search_match("KR_1", "me");
        game.participants[6].remake = true;
        assert_eq!(
            summary(&game, "me", &Lookups::default()).unwrap().result,
            MatchResult::Remake
        );
    }
}
