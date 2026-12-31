//! 지금 게임의 맵(소환사의 협곡 / 칼바람 나락). 추천 룬·추천 아이템을 맵에 맞게 고르는 데 쓴다.
//! `GET /lol-gameflow/v1/session` 의 필드(`gameData.queue.mapId`·`gameMode`, `map.id`·`gameMode`)는
//! 실제 클라이언트로 **확인 필요** — 어느 하나라도 칼바람이면 칼바람으로 보고, 모르면 협곡으로 둔다.

use serde::{Deserialize, Serialize};
use serde_json::Value;

pub const GAMEFLOW_SESSION_PATH: &str = "/lol-gameflow/v1/session";

const SUMMONERS_RIFT_MAP_ID: i64 = 11;
const HOWLING_ABYSS_MAP_ID: i64 = 12;
const ARAM_MODE: &str = "ARAM";

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum GameMap {
    /// 소환사의 협곡 (일반·랭크 등). 모를 때도 이것
    #[default]
    SummonersRift,
    /// 칼바람 나락 (ARAM)
    HowlingAbyss,
}

impl GameMap {
    /// LCU·게임 파일의 맵 번호 (추천 룬 요청의 `map/{id}`, 아이템 추천의 `mMapID`)
    pub fn map_id(self) -> i64 {
        match self {
            Self::SummonersRift => SUMMONERS_RIFT_MAP_ID,
            Self::HowlingAbyss => HOWLING_ABYSS_MAP_ID,
        }
    }

    /// 포지션이 있는 맵인지 (칼바람에는 없다)
    pub fn has_positions(self) -> bool {
        self == Self::SummonersRift
    }
}

/// 맵 번호·모드 이름 한 쌍이 칼바람인지
fn is_aram(map_id: Option<i64>, mode: Option<&str>) -> bool {
    map_id == Some(HOWLING_ABYSS_MAP_ID)
        || mode.is_some_and(|mode| mode.eq_ignore_ascii_case(ARAM_MODE))
}

/// gameflow session → 맵. 모양이 달라도 실패하지 않고 협곡으로 둔다.
pub fn parse_game_map(session: &Value) -> GameMap {
    let queue = session.pointer("/gameData/queue");
    let map = session.get("map");
    let from_queue = is_aram(
        queue.and_then(|q| q.get("mapId")).and_then(Value::as_i64),
        queue
            .and_then(|q| q.get("gameMode"))
            .and_then(Value::as_str),
    );
    let from_map = is_aram(
        map.and_then(|m| m.get("id")).and_then(Value::as_i64),
        map.and_then(|m| m.get("gameMode")).and_then(Value::as_str),
    );
    if from_queue || from_map {
        GameMap::HowlingAbyss
    } else {
        GameMap::SummonersRift
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn 큐의_맵_번호나_모드가_칼바람이면_칼바람() {
        let by_map =
            json!({ "gameData": { "queue": { "id": 450, "mapId": 12, "gameMode": "ARAM" } } });
        assert_eq!(parse_game_map(&by_map), GameMap::HowlingAbyss);
        let mode_only = json!({ "gameData": { "queue": { "gameMode": "aram" } } });
        assert_eq!(parse_game_map(&mode_only), GameMap::HowlingAbyss);
        let map_field = json!({ "map": { "id": 12, "gameMode": "ARAM" } });
        assert_eq!(parse_game_map(&map_field), GameMap::HowlingAbyss);
    }

    #[test]
    fn 협곡이거나_모양이_다르면_협곡() {
        let ranked = json!({ "gameData": { "queue": { "id": 420, "mapId": 11, "gameMode": "CLASSIC" } }, "map": { "id": 11 } });
        assert_eq!(parse_game_map(&ranked), GameMap::SummonersRift);
        assert_eq!(parse_game_map(&json!({})), GameMap::SummonersRift);
        assert_eq!(parse_game_map(&Value::Null), GameMap::SummonersRift);
        assert_eq!(
            parse_game_map(&json!({ "gameData": { "queue": { "mapId": "12" } } })),
            GameMap::SummonersRift
        );
    }

    #[test]
    fn 맵_번호와_포지션_유무와_직렬화() {
        assert_eq!(GameMap::SummonersRift.map_id(), 11);
        assert_eq!(GameMap::HowlingAbyss.map_id(), 12);
        assert!(GameMap::SummonersRift.has_positions());
        assert!(!GameMap::HowlingAbyss.has_positions());
        assert_eq!(
            serde_json::to_value(GameMap::HowlingAbyss).unwrap(),
            json!("howlingAbyss")
        );
        assert_eq!(
            serde_json::from_value::<GameMap>(json!("summonersRift")).unwrap(),
            GameMap::SummonersRift
        );
    }
}
