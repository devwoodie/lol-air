//! 화면에서 쓰는 LCU 조회. 엔드포인트는 공식 문서가 없어 실제 클라이언트로 확인 필요.

use super::client::LcuClient;
use super::error::LcuError;
use super::models::{RankedStats, Summoner, parse_ranked_stats, parse_summoner};
use crate::matchmaking::ready_check::ReadyCheck;

pub const CURRENT_SUMMONER_PATH: &str = "/lol-summoner/v1/current-summoner";
pub const CURRENT_RANKED_STATS_PATH: &str = "/lol-ranked/v1/current-ranked-stats";
pub const READY_CHECK_PATH: &str = "/lol-matchmaking/v1/ready-check";
pub const ACCEPT_READY_CHECK_PATH: &str = "/lol-matchmaking/v1/ready-check/accept";

pub async fn fetch_current_summoner(client: &LcuClient) -> Result<Summoner, LcuError> {
    let value = client.get_json(CURRENT_SUMMONER_PATH).await?;
    Ok(parse_summoner(value)?)
}

pub async fn fetch_ranked_stats(client: &LcuClient) -> Result<RankedStats, LcuError> {
    let value = client.get_json(CURRENT_RANKED_STATS_PATH).await?;
    Ok(parse_ranked_stats(value)?)
}

/// 지금 수락 창. 없으면(404) None.
pub async fn fetch_ready_check(client: &LcuClient) -> Result<Option<ReadyCheck>, LcuError> {
    match client.get_json(READY_CHECK_PATH).await {
        Ok(value) => Ok(ReadyCheck::from_value(&value)),
        Err(LcuError::Status(404)) => Ok(None),
        Err(error) => Err(error),
    }
}

pub async fn accept_ready_check(client: &LcuClient) -> Result<(), LcuError> {
    client.post_empty(ACCEPT_READY_CHECK_PATH).await
}

/// 클라이언트가 요청을 받을 준비가 됐는지. 막 켜졌을 때는 실패할 수 있다.
pub async fn is_ready(client: &LcuClient) -> bool {
    fetch_current_summoner(client).await.is_ok()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::lcu::credentials::Credentials;
    use serde_json::json;
    use wiremock::matchers::{header, method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    // "riot:test-token" 의 base64
    const AUTH: &str = "Basic cmlvdDp0ZXN0LXRva2Vu";

    async fn fake_lcu() -> (MockServer, LcuClient) {
        let server = MockServer::start().await;
        let credentials = Credentials {
            port: 0,
            token: "test-token".into(),
        };
        let client = LcuClient::with_base_url(&server.uri(), &credentials).unwrap();
        (server, client)
    }

    #[tokio::test]
    async fn 소환사를_basic_인증으로_가져온다() {
        let (server, client) = fake_lcu().await;
        Mock::given(method("GET"))
            .and(path(CURRENT_SUMMONER_PATH))
            .and(header("authorization", AUTH))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "gameName": "Hide on bush", "tagLine": "KR1", "profileIconId": 6,
                "summonerLevel": 712, "puuid": "p"
            })))
            .expect(1)
            .mount(&server)
            .await;

        let summoner = fetch_current_summoner(&client).await.unwrap();
        assert_eq!(summoner.game_name, "Hide on bush");
        assert_eq!(summoner.summoner_level, 712);
    }

    #[tokio::test]
    async fn 랭크를_가져온다() {
        let (server, client) = fake_lcu().await;
        Mock::given(method("GET"))
            .and(path(CURRENT_RANKED_STATS_PATH))
            .and(header("authorization", AUTH))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({
                "queueMap": { "RANKED_SOLO_5x5": { "tier": "EMERALD", "division": "IV", "leaguePoints": 3, "wins": 1, "losses": 2 } }
            })))
            .mount(&server)
            .await;

        let ranked = fetch_ranked_stats(&client).await.unwrap();
        assert_eq!(ranked.solo.unwrap().tier.as_deref(), Some("EMERALD"));
        assert!(ranked.flex.is_none());
    }

    #[tokio::test]
    async fn 오류_상태는_status_오류로() {
        let (server, client) = fake_lcu().await;
        Mock::given(method("GET"))
            .and(path(CURRENT_SUMMONER_PATH))
            .respond_with(ResponseTemplate::new(404))
            .mount(&server)
            .await;

        assert!(matches!(
            fetch_current_summoner(&client).await,
            Err(LcuError::Status(404))
        ));
        assert!(!is_ready(&client).await);
    }

    #[tokio::test]
    async fn 소환사를_받으면_준비된_것() {
        let (server, client) = fake_lcu().await;
        Mock::given(method("GET"))
            .and(path(CURRENT_SUMMONER_PATH))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "gameName": "a" })))
            .mount(&server)
            .await;

        assert!(is_ready(&client).await);
    }

    #[tokio::test]
    async fn 서버가_없으면_request_오류() {
        let credentials = Credentials {
            port: 0,
            token: "t".into(),
        };
        let client = LcuClient::with_base_url("http://127.0.0.1:9", &credentials).unwrap();
        assert!(matches!(
            fetch_current_summoner(&client).await,
            Err(LcuError::Request(_))
        ));
    }

    /// `pnpm mock:lcu` 를 켠 채 `cargo test -- --ignored` 로 실행: 실제 TLS 클라이언트로 붙어 본다.
    #[tokio::test]
    #[ignore = "pnpm mock:lcu 가 켜져 있어야 한다"]
    async fn mock_lcu_에_실제_tls_로_붙는다() {
        let path = std::env::temp_dir().join("lol-air-mock").join("lockfile");
        let content = std::fs::read_to_string(path).expect("mock lockfile");
        let credentials = crate::lcu::credentials::parse_lockfile(&content).unwrap();
        let client = LcuClient::connect(&credentials).unwrap();

        let summoner = fetch_current_summoner(&client).await.unwrap();
        assert_eq!(summoner.game_name, "바람의검객");
        let ranked = fetch_ranked_stats(&client).await.unwrap();
        assert!(ranked.solo.is_some());
    }
}
