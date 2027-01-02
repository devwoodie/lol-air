//! 전적 받기, 상세 캐시(끝난 경기라 바뀌지 않음), 게임이 끝나면 목록 갱신 알림.

use std::collections::HashMap;
use std::sync::Arc;

use tauri::{AppHandle, Emitter, Manager};
use thiserror::Error;
use tokio::sync::{Mutex, RwLock};

use crate::error_body::{ErrorKind, serialize_as_error_body};
use crate::lcu::client::LcuClient;

use super::champion_record::{CHAMPION_RECORD_PATH, ChampionRecord, champion_record};
use super::parse::{RawGame, parse_game, parse_games};
use super::view::{Lookups, MatchDetail, MatchSummary, build_detail, build_summary};
use crate::game_mode::GameMap;

/// 최근 20판 (확인 필요)
pub const RECENT_MATCHES_PATH: &str =
    "/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=19";
/// 화면에 목록을 다시 불러오라고 알린다
pub const MATCHES_CHANGED_EVENT: &str = "matches://changed";

pub fn game_path(game_id: i64) -> String {
    format!("/lol-match-history/v1/games/{game_id}")
}

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum MatchError {
    #[error("롤 클라이언트에 연결되어 있지 않습니다")]
    NotConnected,
    #[error("전적을 불러오지 못했어요")]
    Unavailable,
}

impl ErrorKind for MatchError {
    fn kind(&self) -> &'static str {
        match self {
            Self::NotConnected => "notConnected",
            Self::Unavailable => "unavailable",
        }
    }
}

serialize_as_error_body!(MatchError);

/// 게임이 끝났다고 볼 단계 변화: EndOfGame 이 되거나, 게임 끝 단계에서 None 으로 (확인 필요)
pub fn should_refresh_matches(previous: Option<&str>, next: &str) -> bool {
    const AFTER_GAME: [&str; 3] = ["WaitingForStats", "PreEndOfGame", "EndOfGame"];
    next == "EndOfGame" || (next == "None" && previous.is_some_and(|p| AFTER_GAME.contains(&p)))
}

#[derive(Default)]
pub struct MatchesState {
    /// gameId → 받은 경기. 이름·"내 줄"은 보여 줄 때마다 붙인다(이름표를 못 받은 결과가 남지 않게)
    games: RwLock<HashMap<i64, Arc<RawGame>>>,
    last_phase: Mutex<Option<String>>,
}

impl MatchesState {
    pub async fn recent(
        &self,
        client: &LcuClient,
        my_puuid: Option<&str>,
        lookups: &Lookups<'_>,
    ) -> Result<Vec<MatchSummary>, MatchError> {
        let value = client
            .get_json(RECENT_MATCHES_PATH)
            .await
            .map_err(|_| MatchError::Unavailable)?;
        let mut summaries: Vec<MatchSummary> = parse_games(&value)
            .iter()
            .filter_map(|game| build_summary(game, my_puuid, lookups))
            .collect();
        // 최근 경기 먼저
        summaries.sort_by_key(|m| std::cmp::Reverse(m.created_at));
        Ok(summaries)
    }

    /// 그 챔피언의 최근 기록 (최근 50판에서 그 맵 경기만)
    pub async fn champion_record(
        &self,
        client: &LcuClient,
        my_puuid: Option<&str>,
        champion_id: i64,
        map: GameMap,
    ) -> Result<ChampionRecord, MatchError> {
        let value = client
            .get_json(CHAMPION_RECORD_PATH)
            .await
            .map_err(|_| MatchError::Unavailable)?;
        Ok(champion_record(
            &parse_games(&value),
            my_puuid,
            champion_id,
            map,
        ))
    }

    pub async fn detail(
        &self,
        client: &LcuClient,
        game_id: i64,
        my_puuid: Option<&str>,
        lookups: &Lookups<'_>,
    ) -> Result<MatchDetail, MatchError> {
        let game = self.game(client, game_id).await?;
        Ok(build_detail(&game, my_puuid, lookups))
    }

    async fn game(&self, client: &LcuClient, game_id: i64) -> Result<Arc<RawGame>, MatchError> {
        if let Some(found) = self.games.read().await.get(&game_id) {
            return Ok(found.clone());
        }
        let value = client
            .get_json(&game_path(game_id))
            .await
            .map_err(|_| MatchError::Unavailable)?;
        let game = Arc::new(parse_game(&value).ok_or(MatchError::Unavailable)?);
        self.games.write().await.insert(game_id, game.clone());
        Ok(game)
    }

    /// 단계를 기억하고, 게임이 끝났으면 true
    pub async fn observe_phase(&self, phase: &str) -> bool {
        let mut last = self.last_phase.lock().await;
        let refresh = should_refresh_matches(last.as_deref(), phase);
        *last = Some(phase.to_owned());
        refresh
    }
}

/// 웹소켓 gameflow-phase 이벤트: 게임이 끝나면 matches://changed
pub async fn handle_gameflow_phase(app: &AppHandle, phase: &serde_json::Value) {
    let Some(phase) = phase.as_str() else {
        return;
    };
    if app.state::<MatchesState>().observe_phase(phase).await {
        let _ = app.emit(MATCHES_CHANGED_EVENT, ());
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::lcu::credentials::Credentials;
    use serde_json::json;
    use wiremock::matchers::{method, path, query_param};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    async fn client(server: &MockServer) -> LcuClient {
        let credentials = Credentials {
            port: 0,
            token: "t".into(),
        };
        LcuClient::with_base_url(&server.uri(), &credentials).unwrap()
    }

    fn game(id: i64, created: i64) -> serde_json::Value {
        json!({
            "gameId": id, "gameCreation": created, "gameDuration": 1800, "queueId": 420,
            "participants": [{ "participantId": 1, "teamId": 100, "championId": 103, "stats": { "win": true, "deaths": 0 } }],
            "participantIdentities": [{ "participantId": 1, "player": { "puuid": "me" } }]
        })
    }

    #[tokio::test]
    async fn 최근_20판을_최근_것_먼저() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(
                "/lol-match-history/v1/products/lol/current-summoner/matches",
            ))
            .and(query_param("begIndex", "0"))
            .and(query_param("endIndex", "19"))
            .respond_with(ResponseTemplate::new(200).set_body_json(
                json!({ "games": { "games": [game(1, 100), game(2, 300), game(3, 200)] } }),
            ))
            .mount(&server)
            .await;
        let list = MatchesState::default()
            .recent(&client(&server).await, Some("me"), &Lookups::default())
            .await
            .unwrap();
        assert_eq!(
            list.iter().map(|m| m.game_id).collect::<Vec<_>>(),
            [2, 3, 1]
        );
        assert_eq!(list[0].kda, "Perfect");
    }

    #[tokio::test]
    async fn 목록을_못_받으면_unavailable() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .respond_with(ResponseTemplate::new(500))
            .mount(&server)
            .await;
        assert_eq!(
            MatchesState::default()
                .recent(&client(&server).await, None, &Lookups::default())
                .await,
            Err(MatchError::Unavailable)
        );
    }

    #[tokio::test]
    async fn 상세는_경기별로_캐시() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(game_path(1)))
            .respond_with(ResponseTemplate::new(200).set_body_json(game(1, 100)))
            .expect(1)
            .mount(&server)
            .await;
        let state = MatchesState::default();
        let client = client(&server).await;
        let first = state
            .detail(&client, 1, Some("me"), &Lookups::default())
            .await
            .unwrap();
        assert!(first.teams[0].players[0].me);
        let again = state
            .detail(&client, 1, Some("me"), &Lookups::default())
            .await
            .unwrap();
        assert_eq!(first, again);
    }

    #[tokio::test]
    async fn 이름표를_못_받았으면_다음에_이름을_붙인다() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(game_path(1)))
            .respond_with(ResponseTemplate::new(200).set_body_json(game(1, 100)))
            .expect(1)
            .mount(&server)
            .await;
        let state = MatchesState::default();
        let client = client(&server).await;
        let nameless = state
            .detail(&client, 1, Some("me"), &Lookups::default())
            .await
            .unwrap();
        assert!(!nameless.names_ready);
        assert_eq!(nameless.teams[0].players[0].champion_name, "");

        let champions = HashMap::from([(103, "아리".to_owned())]);
        let assets = HashMap::new();
        let lookups = Lookups {
            champions: Some(&champions),
            spells: Some(&assets),
            perks: Some(&assets),
            styles: Some(&assets),
            items: Some(&assets),
        };
        let named = state
            .detail(&client, 1, Some("me"), &lookups)
            .await
            .unwrap();
        assert!(named.names_ready);
        assert_eq!(named.teams[0].players[0].champion_name, "아리");
    }

    #[tokio::test]
    async fn 상세가_없거나_모양이_다르면_unavailable() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(game_path(2)))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "new": "shape" })))
            .mount(&server)
            .await;
        let state = MatchesState::default();
        let client = client(&server).await;
        assert_eq!(
            state.detail(&client, 2, None, &Lookups::default()).await,
            Err(MatchError::Unavailable)
        );
        assert_eq!(
            state.detail(&client, 3, None, &Lookups::default()).await,
            Err(MatchError::Unavailable)
        );
    }

    #[test]
    fn 게임이_끝나면_목록_갱신() {
        assert!(should_refresh_matches(Some("InProgress"), "EndOfGame"));
        assert!(should_refresh_matches(None, "EndOfGame"));
        assert!(should_refresh_matches(Some("EndOfGame"), "None"));
        assert!(should_refresh_matches(Some("PreEndOfGame"), "None"));
        assert!(!should_refresh_matches(Some("Lobby"), "None"));
        assert!(!should_refresh_matches(None, "None"));
        assert!(!should_refresh_matches(Some("ChampSelect"), "InProgress"));
    }

    #[tokio::test]
    async fn 단계를_기억해서_판단() {
        let state = MatchesState::default();
        assert!(!state.observe_phase("InProgress").await);
        assert!(state.observe_phase("EndOfGame").await);
        assert!(state.observe_phase("None").await);
        assert!(!state.observe_phase("None").await);
    }

    /// `pnpm mock:lcu` 를 켠 채 `cargo test -- --ignored` 로 실행: 가짜 전적 20판과 상세 10명
    #[tokio::test]
    #[ignore = "pnpm mock:lcu 가 켜져 있어야 한다"]
    async fn mock_lcu_의_최근_전적과_상세() {
        let lockfile = std::env::temp_dir().join("lol-air-mock").join("lockfile");
        let content = std::fs::read_to_string(lockfile).expect("mock lockfile");
        let credentials = crate::lcu::credentials::parse_lockfile(&content).unwrap();
        let client = LcuClient::connect(&credentials).unwrap();
        let state = MatchesState::default();
        let lookups = Lookups::default();
        let list = state
            .recent(&client, Some("mock-puuid-0000"), &lookups)
            .await
            .unwrap();
        assert!(list.len() >= 20);
        assert!(list.windows(2).all(|w| w[0].created_at >= w[1].created_at));
        let detail = state
            .detail(&client, list[0].game_id, Some("mock-puuid-0000"), &lookups)
            .await
            .unwrap();
        assert_eq!(
            detail.teams.iter().map(|t| t.players.len()).sum::<usize>(),
            10
        );
        assert!(detail.teams[0].players.iter().any(|p| p.me));
    }

    #[test]
    fn 오류는_kind_와_문구로() {
        assert_eq!(
            serde_json::to_value(MatchError::Unavailable).unwrap(),
            json!({ "kind": "unavailable", "message": "전적을 불러오지 못했어요" })
        );
    }
}
