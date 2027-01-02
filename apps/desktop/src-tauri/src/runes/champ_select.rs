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

/// 밴·픽 차례 하나. 픽은 확정하면 completed 가 true
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawAction {
    actor_cell_id: Option<i64>,
    #[serde(rename = "type")]
    kind: Option<String>,
    completed: bool,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawSession {
    local_player_cell_id: Option<i64>,
    my_team: Vec<RawMember>,
    /// 순서별 묶음. 모양이 달라도 나머지는 쓸 수 있게 Value 로 받는다
    actions: Value,
}

/// 내 픽을 확정했는지. 내 픽 차례가 없으면(칼바람처럼 챔피언이 정해져 나옴) None
fn pick_completed(actions: &Value, my_cell: i64) -> Option<bool> {
    let mut picks = actions
        .as_array()?
        .iter()
        .filter_map(Value::as_array)
        .flatten()
        .filter_map(|action| serde_json::from_value::<RawAction>(action.clone()).ok())
        .filter(|action| {
            action.actor_cell_id == Some(my_cell) && action.kind.as_deref() == Some("pick")
        })
        .peekable();
    picks.peek()?;
    Some(picks.any(|action| action.completed))
}

/// 내 챔피언 선택 상태
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct MyPick {
    /// 고른 챔피언(확정 전에 눌러 둔 것 포함), 없으면 고르려는 챔피언(pick intent). 둘 다 없으면 None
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
    let picked = positive(me.champion_id);
    // 확정 전에 눌러만 둬도 championId 가 채워질 수 있어 픽 차례가 끝났는지로 본다
    let locked = picked.is_some() && pick_completed(&raw.actions, my_cell).unwrap_or(true);
    Some(MyPick {
        champion_id: picked.or(positive(me.champion_pick_intent)),
        locked,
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

    fn with_actions(champion_id: i64, actions: Value) -> Option<MyPick> {
        let mut value = session(
            json!({ "cellId": 2, "championId": champion_id, "championPickIntent": 0, "assignedPosition": "middle" }),
        );
        value["actions"] = actions;
        parse_my_pick(&value)
    }

    #[test]
    fn 눌러만_둔_챔피언은_확정이_아니다() {
        let hover = with_actions(
            103,
            json!([
                [{ "actorCellId": 2, "type": "ban", "championId": 157, "completed": true }],
                [
                    { "actorCellId": 0, "type": "pick", "championId": 157, "completed": true },
                    { "actorCellId": 2, "type": "pick", "championId": 103, "completed": false }
                ]
            ]),
        )
        .unwrap();
        assert_eq!(hover.champion_id, Some(103));
        assert!(!hover.locked);
    }

    #[test]
    fn 픽을_마치면_확정_교환해서_챔피언이_달라져도_확정() {
        let actions =
            json!([[{ "actorCellId": 2, "type": "pick", "championId": 103, "completed": true }]]);
        assert!(with_actions(103, actions.clone()).unwrap().locked);
        assert!(with_actions(134, actions).unwrap().locked);
    }

    #[test]
    fn 내_픽_차례가_없으면_정해진_챔피언을_확정으로() {
        for actions in [
            json!([]),
            Value::Null,
            json!("x"),
            json!([[{ "actorCellId": 0, "type": "pick", "completed": false }]]),
        ] {
            assert!(with_actions(103, actions).unwrap().locked);
        }
        assert!(!with_actions(0, json!([])).unwrap().locked);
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
