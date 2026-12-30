//! match-history 응답을 관대하게 읽는다(필드가 없으면 기본값). 실제 응답 모양은 확인 필요.

use serde::Deserialize;
use serde_json::Value;

#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct RawStats {
    pub win: bool,
    pub kills: i64,
    pub deaths: i64,
    pub assists: i64,
    pub total_minions_killed: i64,
    pub neutral_minions_killed: i64,
    pub item0: i64,
    pub item1: i64,
    pub item2: i64,
    pub item3: i64,
    pub item4: i64,
    pub item5: i64,
    pub item6: i64,
    pub perk0: i64,
    pub perk_sub_style: i64,
    pub champ_level: i64,
    pub total_damage_dealt_to_champions: i64,
    pub gold_earned: i64,
    pub vision_score: i64,
    pub wards_placed: i64,
    pub game_ended_in_early_surrender: bool,
}

impl RawStats {
    pub fn items(&self) -> [i64; 7] {
        [
            self.item0, self.item1, self.item2, self.item3, self.item4, self.item5, self.item6,
        ]
    }

    pub fn cs(&self) -> i64 {
        self.total_minions_killed + self.neutral_minions_killed
    }
}

#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct RawParticipant {
    pub participant_id: i64,
    pub team_id: i64,
    pub champion_id: i64,
    pub spell1_id: i64,
    pub spell2_id: i64,
    pub stats: RawStats,
}

#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct RawPlayer {
    pub game_name: Option<String>,
    pub tag_line: Option<String>,
    pub summoner_name: Option<String>,
    pub puuid: Option<String>,
}

impl RawPlayer {
    /// (이름, 태그). Riot ID(gameName#tagLine)가 있으면 그것, 없으면 예전 소환사 이름
    pub fn display_name(&self) -> (String, Option<String>) {
        let non_empty =
            |s: &Option<String>| s.as_deref().filter(|v| !v.is_empty()).map(str::to_owned);
        match non_empty(&self.game_name) {
            Some(name) => (name, non_empty(&self.tag_line)),
            None => (non_empty(&self.summoner_name).unwrap_or_default(), None),
        }
    }
}

#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct RawIdentity {
    pub participant_id: i64,
    pub player: RawPlayer,
}

#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct RawTeam {
    pub team_id: i64,
    /// "Win"/"Fail" 문자열 또는 bool (확인 필요)
    pub win: Value,
}

impl RawTeam {
    pub fn won(&self) -> bool {
        match &self.win {
            Value::Bool(win) => *win,
            Value::String(win) => win.eq_ignore_ascii_case("win"),
            _ => false,
        }
    }
}

#[derive(Debug, Default, Clone, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct RawGame {
    pub game_id: i64,
    /// 시작 시각 (ms)
    pub game_creation: i64,
    /// 초
    pub game_duration: i64,
    pub queue_id: i64,
    pub game_mode: String,
    pub participants: Vec<RawParticipant>,
    pub participant_identities: Vec<RawIdentity>,
    pub teams: Vec<RawTeam>,
}

impl RawGame {
    pub fn identity(&self, participant_id: i64) -> Option<&RawPlayer> {
        self.participant_identities
            .iter()
            .find(|identity| identity.participant_id == participant_id)
            .map(|identity| &identity.player)
    }

    /// 내 칸: puuid 가 맞는 참가자, 없으면 첫 참가자(목록 응답은 나 하나만 온다고 알려짐, 확인 필요)
    pub fn me(&self, my_puuid: Option<&str>) -> Option<&RawParticipant> {
        my_puuid
            .and_then(|puuid| {
                self.participants.iter().find(|p| {
                    self.identity(p.participant_id)
                        .and_then(|player| player.puuid.as_deref())
                        == Some(puuid)
                })
            })
            .or_else(|| self.participants.first())
    }
}

/// 목록 응답: `{ games: { games: [...] } }`, `{ games: [...] }`, `[...]` 모두 받는다
pub fn parse_games(value: &Value) -> Vec<RawGame> {
    let games = value.get("games").unwrap_or(value);
    let games = games.get("games").unwrap_or(games);
    games
        .as_array()
        .map(|games| {
            games
                .iter()
                .filter_map(|game| serde_json::from_value::<RawGame>(game.clone()).ok())
                .filter(|game| game.game_id != 0)
                .collect()
        })
        .unwrap_or_default()
}

pub fn parse_game(value: &Value) -> Option<RawGame> {
    serde_json::from_value::<RawGame>(value.clone())
        .ok()
        .filter(|game| game.game_id != 0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn 목록은_세_가지_모양을_받는다() {
        let game = json!({ "gameId": 1, "participants": [] });
        assert_eq!(
            parse_games(&json!({ "games": { "games": [game] } })).len(),
            1
        );
        assert_eq!(parse_games(&json!({ "games": [game] })).len(), 1);
        assert_eq!(parse_games(&json!([game])).len(), 1);
        assert!(parse_games(&json!({ "new": "shape" })).is_empty());
    }

    #[test]
    fn 이상한_경기는_건너뛴다() {
        let games = parse_games(&json!([{ "gameId": 1 }, "x", { "gameId": "bad" }, {}]));
        assert_eq!(games.len(), 1);
    }

    #[test]
    fn 이름은_riot_id_먼저_없으면_소환사_이름() {
        let riot = RawPlayer {
            game_name: Some("Hide on bush".into()),
            tag_line: Some("KR1".into()),
            summoner_name: Some("옛 이름".into()),
            puuid: None,
        };
        assert_eq!(
            riot.display_name(),
            ("Hide on bush".into(), Some("KR1".into()))
        );
        let old = RawPlayer {
            game_name: Some(String::new()),
            summoner_name: Some("옛 이름".into()),
            ..RawPlayer::default()
        };
        assert_eq!(old.display_name(), ("옛 이름".into(), None));
    }

    #[test]
    fn 팀_승패는_문자열과_bool_둘_다() {
        let team = |win| RawTeam { team_id: 100, win };
        assert!(team(json!("Win")).won());
        assert!(!team(json!("Fail")).won());
        assert!(team(json!(true)).won());
        assert!(!team(Value::Null).won());
    }

    #[test]
    fn 내_칸은_puuid_로_찾고_없으면_첫_참가자() {
        let game = parse_game(&json!({
            "gameId": 1,
            "participants": [{ "participantId": 1, "championId": 1 }, { "participantId": 2, "championId": 103 }],
            "participantIdentities": [
                { "participantId": 1, "player": { "puuid": "other" } },
                { "participantId": 2, "player": { "puuid": "me" } }
            ]
        }))
        .unwrap();
        assert_eq!(game.me(Some("me")).unwrap().champion_id, 103);
        assert_eq!(game.me(Some("nobody")).unwrap().champion_id, 1);
        assert_eq!(game.me(None).unwrap().champion_id, 1);
    }
}
