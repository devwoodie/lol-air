//! 챔피언 선택 세션 파싱. `/lol-champ-select/v1/session` 필드는 실제 클라이언트로 확인 필요.

use serde::Deserialize;
use serde_json::Value;

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawMember {
    cell_id: Option<i64>,
    champion_id: Option<i64>,
    champion_pick_intent: Option<i64>,
    assigned_position: Option<String>,
    spell1_id: Option<i64>,
    spell2_id: Option<i64>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawSession {
    local_player_cell_id: Option<i64>,
    my_team: Vec<RawMember>,
}

/// 내 챔피언 선택 상태
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MyPick {
    /// 확정 챔피언, 없으면 고르려는 챔피언(pick intent). 둘 다 없으면 None
    pub champion_id: Option<i64>,
    /// 확정했는지
    pub locked: bool,
    /// top·jungle·middle·bottom·utility (소문자). 일반 게임 등에서는 None
    pub position: Option<String>,
    /// 지금 스펠 (D = spell1, F = spell2). 둘 다 있어야 Some
    pub spells: Option<(i64, i64)>,
}

/// 세션에서 내 칸을 찾는다. 세션이 아니거나 내 칸이 없으면 None.
pub fn parse_my_pick(session: &Value) -> Option<MyPick> {
    let raw: RawSession = serde_json::from_value(session.clone()).ok()?;
    let my_cell = raw.local_player_cell_id?;
    let me = raw
        .my_team
        .into_iter()
        .find(|member| member.cell_id == Some(my_cell))?;
    let positive = |id: Option<i64>| id.filter(|id| *id > 0);
    let locked_id = positive(me.champion_id);
    Some(MyPick {
        champion_id: locked_id.or(positive(me.champion_pick_intent)),
        locked: locked_id.is_some(),
        position: me
            .assigned_position
            .map(|position| position.to_lowercase())
            .filter(|position| !position.is_empty()),
        spells: positive(me.spell1_id).zip(positive(me.spell2_id)),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn session(me: Value) -> Value {
        json!({
            "localPlayerCellId": 2,
            "myTeam": [
                { "cellId": 0, "championId": 157, "championPickIntent": 0, "assignedPosition": "top" },
                me,
                { "cellId": 4, "championId": 0, "championPickIntent": 0, "assignedPosition": "utility" }
            ],
            "timer": { "phase": "BAN_PICK" }
        })
    }

    #[test]
    fn 확정한_챔피언과_포지션() {
        let value = session(
            json!({ "cellId": 2, "championId": 103, "championPickIntent": 0, "assignedPosition": "MIDDLE", "spell1Id": 14, "spell2Id": 4 }),
        );
        assert_eq!(
            parse_my_pick(&value),
            Some(MyPick {
                champion_id: Some(103),
                locked: true,
                position: Some("middle".into()),
                spells: Some((14, 4)),
            })
        );
    }

    #[test]
    fn 확정_전에는_고르려는_챔피언() {
        let value = session(
            json!({ "cellId": 2, "championId": 0, "championPickIntent": 134, "assignedPosition": "middle" }),
        );
        assert_eq!(
            parse_my_pick(&value),
            Some(MyPick {
                champion_id: Some(134),
                locked: false,
                position: Some("middle".into()),
                spells: None,
            })
        );
    }

    #[test]
    fn 아무것도_안_골랐으면_챔피언_없음_포지션_빈값은_none() {
        let value = session(
            json!({ "cellId": 2, "championId": 0, "championPickIntent": 0, "assignedPosition": "" }),
        );
        assert_eq!(
            parse_my_pick(&value),
            Some(MyPick {
                champion_id: None,
                locked: false,
                position: None,
                spells: None,
            })
        );
    }

    #[test]
    fn 내_칸이_없거나_세션이_아니면_none() {
        assert_eq!(
            parse_my_pick(&json!({ "localPlayerCellId": 9, "myTeam": [] })),
            None
        );
        assert_eq!(parse_my_pick(&Value::Null), None);
        assert_eq!(parse_my_pick(&json!({ "myTeam": [{ "cellId": 0 }] })), None);
    }
}
