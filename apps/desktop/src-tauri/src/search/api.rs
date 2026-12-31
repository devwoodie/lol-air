//! 우리 검색 서버 호출. 주소는 화면(Vite 환경 변수)이 넘기고, 허용한 주소만 쓴다.

use std::time::Duration;

use reqwest::header::CONTENT_TYPE;
use reqwest::redirect::Policy;
use reqwest::{StatusCode, Url};
use serde::Deserialize;
use serde_json::Value;
use thiserror::Error;

use crate::error_body::{ErrorKind, serialize_as_error_body};

const TIMEOUT: Duration = Duration::from_secs(10);
/// 배포 검색 서버
const PRODUCTION_HOST: &str = "lol-air.devwoodie.com";

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum SearchError {
    #[error("검색어 형식이 올바르지 않아요")]
    Invalid,
    #[error("{0}")]
    NotFound(String),
    #[error("잠시 후 다시 시도해 주세요")]
    RateLimited { retry_after: Option<u64> },
    #[error("검색 서버 설정이 아직 안 됐어요")]
    NotConfigured,
    #[error("검색 서버에 연결할 수 없어요")]
    Unreachable,
    #[error("검색 결과를 불러오지 못했어요")]
    Unavailable,
}

impl ErrorKind for SearchError {
    fn kind(&self) -> &'static str {
        match self {
            Self::Invalid => "invalid",
            Self::NotFound(_) => "notFound",
            Self::RateLimited { .. } => "rateLimited",
            Self::NotConfigured => "notConfigured",
            Self::Unreachable => "unreachable",
            Self::Unavailable => "unavailable",
        }
    }
}

serialize_as_error_body!(SearchError);

/// 개발(localhost·127.0.0.1 의 http)과 배포(https://lol-air.devwoodie.com)만 허용
pub fn validate_base(base: &str) -> Result<Url, SearchError> {
    let url = Url::parse(base).map_err(|_| SearchError::Unreachable)?;
    let host = url.host_str().unwrap_or_default();
    let local = url.scheme() == "http" && matches!(host, "localhost" | "127.0.0.1");
    let production = url.scheme() == "https" && host == PRODUCTION_HOST && url.port().is_none();
    if local || production {
        Ok(url)
    } else {
        Err(SearchError::Unreachable)
    }
}

#[derive(Debug, Deserialize)]
struct ErrorBody {
    error: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct MatchIds {
    match_ids: Vec<String>,
}

fn is_json(response: &reqwest::Response) -> bool {
    response
        .headers()
        .get(CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|v| {
            let v = v.to_ascii_lowercase();
            v.starts_with("application/json") || v.contains("+json")
        })
}

/// 우리 검색 서버의 응답인지 가려서 나눈다.
/// 리다이렉트·HTML·JSON 이 아닌 것·{ error } 가 없는 오류는 그 주소에 다른 서버가 떠 있는 것이라
/// "검색 서버에 연결할 수 없어요"(Unreachable). "찾을 수 없어요"는 우리 서버의 404 + { error } 일 때만.
async fn classify(response: reqwest::Response) -> Result<Value, SearchError> {
    let status = response.status();
    if status.is_redirection() || !is_json(&response) {
        return Err(SearchError::Unreachable);
    }
    let retry_after = response
        .headers()
        .get("Retry-After")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.trim().parse().ok());
    let body: Value = response
        .json()
        .await
        .map_err(|_| SearchError::Unreachable)?;
    if status.is_success() {
        return Ok(body);
    }
    let message = serde_json::from_value::<ErrorBody>(body)
        .ok()
        .and_then(|body| body.error);
    Err(match (status, message) {
        (StatusCode::TOO_MANY_REQUESTS, _) => SearchError::RateLimited { retry_after },
        (_, None) => SearchError::Unreachable,
        (StatusCode::NOT_FOUND, Some(message)) => SearchError::NotFound(message),
        (StatusCode::BAD_REQUEST, Some(_)) => SearchError::Invalid,
        (StatusCode::SERVICE_UNAVAILABLE, Some(_)) => SearchError::NotConfigured,
        (_, Some(_)) => SearchError::Unavailable,
    })
}

pub struct SearchApi {
    base: Url,
    http: reqwest::Client,
}

impl SearchApi {
    pub fn new(base: &str) -> Result<Self, SearchError> {
        let http = reqwest::Client::builder()
            .timeout(TIMEOUT)
            // 다른 서버의 리다이렉트를 따라가 엉뚱한 응답을 읽지 않게
            .redirect(Policy::none())
            .build()
            .map_err(|_| SearchError::Unreachable)?;
        Ok(Self {
            base: validate_base(base)?,
            http,
        })
    }

    async fn get(&self, path: &str, query: &[(&str, String)]) -> Result<Value, SearchError> {
        let mut url = self.base.join(path).map_err(|_| SearchError::Invalid)?;
        // 쿼리가 없을 때 빈 `?` 가 붙지 않게
        if !query.is_empty() {
            url.query_pairs_mut().extend_pairs(query);
        }
        let response = self
            .http
            .get(url)
            .send()
            .await
            .map_err(|_| SearchError::Unreachable)?;
        classify(response).await
    }

    /// 소환사 + 랭크 (화면이 zod 로 검증하므로 그대로 넘긴다)
    pub async fn summoner(&self, riot_id: &str, platform: &str) -> Result<Value, SearchError> {
        self.get(
            "/api/summoner",
            &[
                ("riotId", riot_id.to_owned()),
                ("platform", platform.to_owned()),
            ],
        )
        .await
    }

    pub async fn match_ids(
        &self,
        puuid: &str,
        start: u32,
        count: u32,
    ) -> Result<Vec<String>, SearchError> {
        let value = self
            .get(
                "/api/matches",
                &[
                    ("puuid", puuid.to_owned()),
                    ("start", start.to_string()),
                    ("count", count.to_string()),
                ],
            )
            .await?;
        serde_json::from_value::<MatchIds>(value)
            .map(|ids| ids.match_ids)
            .map_err(|_| SearchError::Unreachable)
    }

    /// 경기 (서버가 match-v5 를 줄인 모양). 안전한 matchId 만 경로에 넣는다
    pub async fn match_body(&self, match_id: &str) -> Result<Value, SearchError> {
        if !is_match_id(match_id) {
            return Err(SearchError::Invalid);
        }
        self.get(&format!("/api/match/{match_id}"), &[]).await
    }
}

/// `KR_7412000000`
pub fn is_match_id(match_id: &str) -> bool {
    match match_id.split_once('_') {
        Some((platform, number)) => {
            (2..=5).contains(&platform.len())
                && platform
                    .chars()
                    .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit())
                && !number.is_empty()
                && number.len() <= 15
                && number.chars().all(|c| c.is_ascii_digit())
        }
        None => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use wiremock::matchers::{method, path, query_param};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    #[test]
    fn 허용한_주소만() {
        assert!(validate_base("http://localhost:3900").is_ok());
        assert!(validate_base("http://127.0.0.1:3900").is_ok());
        assert!(validate_base("https://lol-air.devwoodie.com").is_ok());
        assert!(validate_base("http://lol-air.devwoodie.com").is_err());
        assert!(validate_base("https://evil.example.com").is_err());
        assert!(validate_base("https://lol-air.devwoodie.com.evil.com").is_err());
        assert!(validate_base("file:///etc/passwd").is_err());
        assert!(validate_base("not a url").is_err());
    }

    #[test]
    fn match_id_형식() {
        assert!(is_match_id("KR_7412000000"));
        assert!(is_match_id("EUW1_1"));
        assert!(!is_match_id("kr_1"));
        assert!(!is_match_id("KR_../x"));
        assert!(!is_match_id("KR_"));
        assert!(!is_match_id("KR"));
    }

    async fn server(route: &str, response: ResponseTemplate) -> (MockServer, SearchApi) {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(route))
            .respond_with(response)
            .mount(&server)
            .await;
        let api = SearchApi::new(&server.uri()).unwrap();
        (server, api)
    }

    #[tokio::test]
    async fn 소환사를_받는다() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/summoner"))
            .and(query_param("riotId", "바람의검객#KR1"))
            .and(query_param("platform", "kr"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "puuid": "p" })))
            .mount(&server)
            .await;
        let api = SearchApi::new(&server.uri()).unwrap();
        assert_eq!(
            api.summoner("바람의검객#KR1", "kr").await.unwrap(),
            json!({ "puuid": "p" })
        );
    }

    fn error_json(status: u16, message: &str) -> ResponseTemplate {
        ResponseTemplate::new(status).set_body_json(json!({ "error": message }))
    }

    #[tokio::test]
    async fn 우리_서버의_오류_json_은_종류대로() {
        let (_s, api) = server("/api/summoner", error_json(404, "소환사를 찾을 수 없어요")).await;
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::NotFound("소환사를 찾을 수 없어요".into()))
        );
        let (_s, api) = server(
            "/api/summoner",
            error_json(429, "잠시 후 다시 시도해 주세요").insert_header("Retry-After", "12"),
        )
        .await;
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::RateLimited {
                retry_after: Some(12)
            })
        );
        let (_s, api) = server("/api/summoner", error_json(503, "설정")).await;
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::NotConfigured)
        );
        let (_s, api) = server("/api/summoner", error_json(400, "형식")).await;
        assert_eq!(api.summoner("a#b", "kr").await, Err(SearchError::Invalid));
        let (_s, api) = server("/api/summoner", error_json(502, "Riot")).await;
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::Unavailable)
        );
    }

    #[tokio::test]
    async fn 리다이렉트_html_은_따라가지_않고_서버_연결_오류() {
        // 그 포트에 다른 dev 서버가 떠 있어 307 + HTML 을 주는 경우
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/summoner"))
            .respond_with(
                ResponseTemplate::new(307)
                    .insert_header("Location", "/login")
                    .set_body_raw("<html>redirect</html>", "text/html"),
            )
            .mount(&server)
            .await;
        Mock::given(method("GET"))
            .and(path("/login"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "puuid": "x" })))
            .expect(0)
            .mount(&server)
            .await;
        let api = SearchApi::new(&server.uri()).unwrap();
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::Unreachable)
        );
    }

    #[tokio::test]
    async fn json_이_아니거나_우리_모양이_아니면_서버_연결_오류() {
        let (_s, api) = server(
            "/api/summoner",
            ResponseTemplate::new(404).set_body_raw("<html>Not Found</html>", "text/html"),
        )
        .await;
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::Unreachable)
        );
        let (_s, api) = server(
            "/api/summoner",
            ResponseTemplate::new(200).set_body_raw("<html>app</html>", "text/html"),
        )
        .await;
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::Unreachable)
        );
        let (_s, api) = server(
            "/api/summoner",
            ResponseTemplate::new(200).set_body_raw("{broken", "application/json"),
        )
        .await;
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::Unreachable)
        );
        // { error } 가 없는 JSON 404 (다른 API 서버)
        let (_s, api) = server(
            "/api/summoner",
            ResponseTemplate::new(404).set_body_json(json!({ "message": "nope" })),
        )
        .await;
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::Unreachable)
        );
    }

    #[tokio::test]
    async fn 경기_목록_모양이_다르면_서버_연결_오류() {
        let (_s, api) = server(
            "/api/matches",
            ResponseTemplate::new(200).set_body_json(json!({ "unexpected": true })),
        )
        .await;
        assert_eq!(
            api.match_ids("puuid", 0, 10).await,
            Err(SearchError::Unreachable)
        );
    }

    #[tokio::test]
    async fn 서버가_꺼져_있으면_연결할_수_없어요() {
        let api = SearchApi::new("http://127.0.0.1:9").unwrap();
        assert_eq!(
            api.summoner("a#b", "kr").await,
            Err(SearchError::Unreachable)
        );
    }

    #[tokio::test]
    async fn 경기_id_목록() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/matches"))
            .and(query_param("start", "10"))
            .and(query_param("count", "10"))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(json!({ "matchIds": ["KR_2", "KR_1"] })),
            )
            .mount(&server)
            .await;
        let api = SearchApi::new(&server.uri()).unwrap();
        assert_eq!(
            api.match_ids("puuid", 10, 10).await.unwrap(),
            ["KR_2", "KR_1"]
        );
    }

    #[tokio::test]
    async fn 이상한_match_id_는_부르지_않는다() {
        let api = SearchApi::new("http://127.0.0.1:9").unwrap();
        assert_eq!(api.match_body("../secret").await, Err(SearchError::Invalid));
    }

    #[test]
    fn 오류는_kind_와_문구로() {
        assert_eq!(
            serde_json::to_value(SearchError::Unreachable).unwrap(),
            json!({ "kind": "unreachable", "message": "검색 서버에 연결할 수 없어요" })
        );
        assert_eq!(
            serde_json::to_value(SearchError::RateLimited { retry_after: None }).unwrap(),
            json!({ "kind": "rateLimited", "message": "잠시 후 다시 시도해 주세요" })
        );
    }
}
