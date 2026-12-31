//! LCU 웹소켓(WAMP) 메시지. `[8, "OnJsonApiEvent", {uri, eventType, data}]` 중 필요한 것만 고른다.

use serde::Serialize;
use serde_json::Value;

/// 구독 메시지 (WAMP SUBSCRIBE)
pub const SUBSCRIBE_MESSAGE: &str = r#"[5, "OnJsonApiEvent"]"#;

/// 처리하는 URI. 필요한 기능이 생기면 늘린다.
const FORWARDED_URI_PREFIXES: [&str; 7] = [
    "/lol-summoner/v1/current-summoner",
    "/lol-ranked/v1/current-ranked-stats",
    READY_CHECK_URI,
    QUEUE_SEARCH_URI,
    GAMEFLOW_PHASE_URI,
    CHAMP_SELECT_SESSION_URI,
    MATCH_HISTORY_URI_PREFIX,
];

/// 전적. 이런 이벤트가 실제로 오는지는 확인 필요 (게임 단계 변화로도 갱신한다)
pub const MATCH_HISTORY_URI_PREFIX: &str = "/lol-match-history/";

/// 게임 단계. 챔피언 선택이 끝났는지 판단에도 쓴다.
pub const GAMEFLOW_PHASE_URI: &str = "/lol-gameflow/v1/gameflow-phase";
/// 챔피언 선택 세션. 백엔드(추천 룬·자동 적용)가 처리한다.
pub const CHAMP_SELECT_SESSION_URI: &str = "/lol-champ-select/v1/session";

/// 매칭 찾는 중(대기 시간). 백엔드가 정리해 matchmaking://search 로 보낸다. 확인 필요
pub const QUEUE_SEARCH_URI: &str = "/lol-matchmaking/v1/search";

/// 매칭 수락 창. 백엔드(자동 수락·알림)가 처리한다.
pub const READY_CHECK_URI: &str = "/lol-matchmaking/v1/ready-check";

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LcuEvent {
    pub uri: String,
    pub event_type: String,
    pub data: Value,
}

/// 웹소켓 텍스트 메시지를 읽어 넘길 이벤트면 Some.
pub fn parse_event_message(text: &str) -> Option<LcuEvent> {
    let message: Value = serde_json::from_str(text).ok()?;
    let [opcode, topic, payload] = message.as_array()?.as_slice() else {
        return None;
    };
    if opcode.as_u64() != Some(8) || topic.as_str() != Some("OnJsonApiEvent") {
        return None;
    }
    let uri = payload.get("uri")?.as_str()?;
    if !FORWARDED_URI_PREFIXES
        .iter()
        .any(|prefix| uri.starts_with(prefix))
    {
        return None;
    }
    Some(LcuEvent {
        uri: uri.to_owned(),
        event_type: payload
            .get("eventType")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned(),
        data: payload.get("data").cloned().unwrap_or(Value::Null),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn 소환사_이벤트를_고른다() {
        let text = r#"[8,"OnJsonApiEvent",{"uri":"/lol-summoner/v1/current-summoner","eventType":"Update","data":{"summonerLevel":100}}]"#;
        assert_eq!(
            parse_event_message(text),
            Some(LcuEvent {
                uri: "/lol-summoner/v1/current-summoner".into(),
                event_type: "Update".into(),
                data: json!({ "summonerLevel": 100 }),
            })
        );
    }

    #[test]
    fn 랭크_이벤트를_고른다() {
        let text = r#"[8,"OnJsonApiEvent",{"uri":"/lol-ranked/v1/current-ranked-stats","eventType":"Update","data":null}]"#;
        let event = parse_event_message(text).expect("랭크 이벤트");
        assert_eq!(event.uri, "/lol-ranked/v1/current-ranked-stats");
        assert_eq!(event.data, Value::Null);
    }

    #[test]
    fn 다른_uri_는_버린다() {
        let text =
            r#"[8,"OnJsonApiEvent",{"uri":"/lol-chat/v1/me","eventType":"Update","data":{}}]"#;
        assert_eq!(parse_event_message(text), None);
    }

    #[test]
    fn 수락_창과_게임_단계_이벤트를_고른다() {
        let ready = r#"[8,"OnJsonApiEvent",{"uri":"/lol-matchmaking/v1/ready-check","eventType":"Update","data":{"state":"InProgress","playerResponse":"None"}}]"#;
        assert_eq!(parse_event_message(ready).unwrap().uri, READY_CHECK_URI);
        let phase = r#"[8,"OnJsonApiEvent",{"uri":"/lol-gameflow/v1/gameflow-phase","eventType":"Update","data":"ReadyCheck"}]"#;
        assert_eq!(
            parse_event_message(phase).unwrap().data,
            json!("ReadyCheck")
        );
    }

    #[test]
    fn 챔피언_선택_세션_이벤트를_고른다() {
        let text = r#"[8,"OnJsonApiEvent",{"uri":"/lol-champ-select/v1/session","eventType":"Delete","data":null}]"#;
        let event = parse_event_message(text).unwrap();
        assert_eq!(event.uri, CHAMP_SELECT_SESSION_URI);
        assert_eq!(event.event_type, "Delete");
    }

    #[test]
    fn 전적_이벤트를_고른다() {
        let text = r#"[8,"OnJsonApiEvent",{"uri":"/lol-match-history/v1/products/lol/current-summoner/matches","eventType":"Update","data":null}]"#;
        assert_eq!(
            parse_event_message(text).map(|e| e.uri),
            Some("/lol-match-history/v1/products/lol/current-summoner/matches".into())
        );
    }

    #[test]
    fn 형식이_다르면_버린다() {
        assert_eq!(parse_event_message(""), None);
        assert_eq!(parse_event_message("not json"), None);
        assert_eq!(parse_event_message(r#"[0,"session",1,"x"]"#), None);
        assert_eq!(parse_event_message(r#"[8,"OnJsonApiEvent"]"#), None);
        assert_eq!(
            parse_event_message(r#"[8,"OnJsonApiEvent",{"eventType":"Update"}]"#),
            None
        );
    }
}
