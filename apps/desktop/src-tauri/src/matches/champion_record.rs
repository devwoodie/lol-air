//! 선택 챔피언 머리글의 "최근 N판 X승 Y패 · KDA 3.2": 내 최근 전적에서 그 챔피언·그 맵 경기만 센다.

use serde::Serialize;

use crate::game_mode::{GameMap, is_mayhem};

use super::parse::RawGame;
use super::view::{MatchResult, result_of};

/// 넓게 받아 거른다 (최근 50판, 확인 필요)
pub const CHAMPION_RECORD_PATH: &str =
    "/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=49";

/// 협곡으로 세는 큐: 솔로·자유 랭크, 일반(드래프트·블라인드), 빠른 대전
const RIFT_QUEUES: [i64; 6] = [420, 440, 400, 430, 480, 490];
const ARAM_QUEUE: i64 = 450;
const ARAM_MODE: &str = "ARAM";

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChampionRecord {
    pub games: u32,
    pub wins: u32,
    pub losses: u32,
    /// (킬 + 어시스트) / 데스, 소수 첫째 자리. 데스가 0 이면 "Perfect", 경기가 없으면 None
    pub kda: Option<String>,
}

fn same_map(game: &RawGame, map: GameMap) -> bool {
    let mayhem = is_mayhem(Some(game.queue_id), Some(&game.game_mode));
    // 아수라장은 증강 때문에 게임이 많이 달라 칼바람과 따로 센다
    let aram =
        !mayhem && (game.queue_id == ARAM_QUEUE || game.game_mode.eq_ignore_ascii_case(ARAM_MODE));
    match map {
        GameMap::HowlingAbyss => aram,
        GameMap::Mayhem => mayhem,
        GameMap::SummonersRift => !aram && RIFT_QUEUES.contains(&game.queue_id),
    }
}

/// 그 챔피언·그 맵 경기만, 다시하기는 뺀다.
pub fn champion_record(
    games: &[RawGame],
    my_puuid: Option<&str>,
    champion_id: i64,
    map: GameMap,
) -> ChampionRecord {
    let played: Vec<(MatchResult, (i64, i64, i64))> = games
        .iter()
        .filter(|game| same_map(game, map))
        .filter_map(|game| {
            let me = game.me(my_puuid)?;
            (me.champion_id == champion_id).then(|| {
                let s = &me.stats;
                (result_of(game, me), (s.kills, s.deaths, s.assists))
            })
        })
        .filter(|(result, _)| *result != MatchResult::Remake)
        .collect();
    let count = |wanted: MatchResult| played.iter().filter(|(r, _)| *r == wanted).count() as u32;
    let (kills, deaths, assists) = played
        .iter()
        .fold((0, 0, 0), |(k, d, a), (_, s)| (k + s.0, d + s.1, a + s.2));
    ChampionRecord {
        games: played.len() as u32,
        wins: count(MatchResult::Win),
        losses: count(MatchResult::Loss),
        kda: (!played.is_empty()).then(|| {
            if deaths <= 0 {
                "Perfect".to_owned()
            } else {
                format!("{:.1}", (kills + assists) as f64 / deaths as f64)
            }
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    use crate::matches::parse::parse_games;

    fn game(
        id: i64,
        queue: i64,
        mode: &str,
        champion: i64,
        win: bool,
        kda: (i64, i64, i64),
        duration: i64,
    ) -> serde_json::Value {
        json!({
            "gameId": id, "queueId": queue, "gameMode": mode, "gameDuration": duration,
            "participants": [{ "participantId": 1, "championId": champion, "stats": {
                "win": win, "kills": kda.0, "deaths": kda.1, "assists": kda.2
            }}],
            "participantIdentities": [{ "participantId": 1, "player": { "puuid": "me" } }]
        })
    }

    fn games() -> Vec<RawGame> {
        parse_games(&json!({ "games": { "games": [
            game(1, 420, "CLASSIC", 103, true, (10, 2, 6), 1800),
            game(2, 400, "CLASSIC", 103, false, (3, 5, 4), 1700),
            game(3, 450, "ARAM", 103, true, (12, 6, 20), 1200),
            game(4, 420, "CLASSIC", 134, true, (5, 1, 5), 1600),
            // 다시하기: 짧게 끝남
            game(5, 420, "CLASSIC", 103, false, (0, 1, 0), 180),
            // 협곡도 칼바람도 아닌 큐(아레나)
            game(6, 1700, "CHERRY", 103, true, (9, 0, 9), 900),
            // 아수라장: 모드 이름이 ARAM 으로 와도 칼바람과 섞이지 않는다
            game(7, 2400, "KIWI", 103, false, (8, 10, 22), 1100),
            game(8, 2400, "ARAM", 103, true, (14, 5, 23), 1000)
        ]}}))
    }

    #[test]
    fn 협곡은_협곡_경기만_다시하기_빼고() {
        let record = champion_record(&games(), Some("me"), 103, GameMap::SummonersRift);
        assert_eq!(
            record,
            ChampionRecord {
                games: 2,
                wins: 1,
                losses: 1,
                // (10+6 + 3+4) / (2+5) = 23/7 = 3.29
                kda: Some("3.3".into()),
            }
        );
    }

    #[test]
    fn 칼바람은_칼바람_경기만() {
        let record = champion_record(&games(), Some("me"), 103, GameMap::HowlingAbyss);
        assert_eq!((record.games, record.wins, record.losses), (1, 1, 0));
        assert_eq!(record.kda.as_deref(), Some("5.3"));
    }

    #[test]
    fn 아수라장은_아수라장_경기만() {
        let record = champion_record(&games(), Some("me"), 103, GameMap::Mayhem);
        assert_eq!((record.games, record.wins, record.losses), (2, 1, 1));
        // (8+22 + 14+23) / (10+5) = 67/15 = 4.47
        assert_eq!(record.kda.as_deref(), Some("4.5"));
    }

    #[test]
    fn 기록이_없으면_0판_데스가_없으면_perfect() {
        let none = champion_record(&games(), Some("me"), 777, GameMap::SummonersRift);
        assert_eq!((none.games, none.kda), (0, None));
        let one_death = champion_record(&games(), Some("me"), 134, GameMap::SummonersRift);
        assert_eq!(one_death.kda.as_deref(), Some("10.0"));
        let flawless = parse_games(&json!([game(9, 420, "CLASSIC", 99, true, (4, 0, 3), 1500)]));
        assert_eq!(
            champion_record(&flawless, Some("me"), 99, GameMap::SummonersRift)
                .kda
                .as_deref(),
            Some("Perfect")
        );
    }
}
