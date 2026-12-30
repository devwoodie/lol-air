//! 롤 패치 버전 (설정 → 정보). 롤 클라이언트에 연결돼 있으면 클라이언트 버전, 아니면 Data Dragon 최신 버전.
//! `GET /lol-patch/v1/game-version` 응답 모양(문자열 "16.24.735.1234")은 실제 클라이언트로 확인 필요.

use std::time::Duration;

use serde::Serialize;
use serde_json::Value;

use crate::lcu::client::LcuClient;

pub const GAME_VERSION_PATH: &str = "/lol-patch/v1/game-version";
pub const DDRAGON_VERSIONS_URL: &str = "https://ddragon.leagueoflegends.com/api/versions.json";
const DDRAGON_TIMEOUT: Duration = Duration::from_secs(5);

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameVersion {
    /// 앞 두 자리 ("16.24")
    pub version: String,
    /// 클라이언트가 아니라 Data Dragon 최신 버전
    pub latest: bool,
}

/// "16.24.735.1234" → "16.24". 숫자 두 자리가 없으면 None.
pub fn short_version(raw: &str) -> Option<String> {
    let mut parts = raw.trim().split('.');
    let major = parts
        .next()
        .filter(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()))?;
    let minor = parts
        .next()
        .filter(|p| !p.is_empty() && p.chars().all(|c| c.is_ascii_digit()))?;
    Some(format!("{major}.{minor}"))
}

/// versions.json(최신이 맨 앞) → 첫 값
pub fn first_ddragon_version(value: &Value) -> Option<String> {
    value.as_array()?.first()?.as_str().map(str::to_owned)
}

async fn from_client(client: &LcuClient) -> Option<GameVersion> {
    let value = client.get_json(GAME_VERSION_PATH).await.ok()?;
    Some(GameVersion {
        version: short_version(value.as_str()?)?,
        latest: false,
    })
}

async fn latest_from_ddragon(url: &str) -> Option<GameVersion> {
    let http = reqwest::Client::builder()
        .timeout(DDRAGON_TIMEOUT)
        .build()
        .ok()?;
    let value: Value = http
        .get(url)
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?
        .json()
        .await
        .ok()?;
    Some(GameVersion {
        version: short_version(&first_ddragon_version(&value)?)?,
        latest: true,
    })
}

/// 클라이언트 버전 우선, 안 되면 Data Dragon 최신. 둘 다 안 되면 None.
pub async fn game_version(client: Option<&LcuClient>, ddragon_url: &str) -> Option<GameVersion> {
    if let Some(client) = client
        && let Some(version) = from_client(client).await
    {
        return Some(version);
    }
    latest_from_ddragon(ddragon_url).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::lcu::credentials::Credentials;
    use serde_json::json;
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    #[test]
    fn 앞_두_자리만() {
        assert_eq!(short_version("16.24.735.1234").as_deref(), Some("16.24"));
        assert_eq!(short_version("16.24.1").as_deref(), Some("16.24"));
        assert_eq!(short_version(" 15.3 ").as_deref(), Some("15.3"));
        assert_eq!(short_version("16"), None);
        assert_eq!(short_version("abc.def"), None);
        assert_eq!(short_version(""), None);
    }

    #[test]
    fn data_dragon_첫_값() {
        assert_eq!(
            first_ddragon_version(&json!(["16.24.1", "16.23.1"])).as_deref(),
            Some("16.24.1")
        );
        assert_eq!(first_ddragon_version(&json!([])), None);
        assert_eq!(first_ddragon_version(&json!({})), None);
    }

    async fn servers(
        lcu_version: Option<&str>,
        ddragon: ResponseTemplate,
    ) -> (MockServer, MockServer, LcuClient) {
        let lcu = MockServer::start().await;
        let response = match lcu_version {
            Some(version) => ResponseTemplate::new(200).set_body_json(json!(version)),
            None => ResponseTemplate::new(404),
        };
        Mock::given(method("GET"))
            .and(path(GAME_VERSION_PATH))
            .respond_with(response)
            .mount(&lcu)
            .await;
        let dd = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/versions.json"))
            .respond_with(ddragon)
            .mount(&dd)
            .await;
        let credentials = Credentials {
            port: 0,
            token: "t".into(),
        };
        let client = LcuClient::with_base_url(&lcu.uri(), &credentials).unwrap();
        (lcu, dd, client)
    }

    #[tokio::test]
    async fn 연결돼_있으면_클라이언트_버전() {
        let (_lcu, dd, client) = servers(
            Some("16.24.735.1234"),
            ResponseTemplate::new(200).set_body_json(json!(["16.25.1"])),
        )
        .await;
        let url = format!("{}/api/versions.json", dd.uri());
        assert_eq!(
            game_version(Some(&client), &url).await,
            Some(GameVersion {
                version: "16.24".into(),
                latest: false
            })
        );
    }

    #[tokio::test]
    async fn 연결_전이거나_클라이언트가_실패하면_data_dragon_최신() {
        let (_lcu, dd, client) = servers(
            None,
            ResponseTemplate::new(200).set_body_json(json!(["16.25.1", "16.24.1"])),
        )
        .await;
        let url = format!("{}/api/versions.json", dd.uri());
        let latest = Some(GameVersion {
            version: "16.25".into(),
            latest: true,
        });
        assert_eq!(game_version(None, &url).await, latest);
        assert_eq!(game_version(Some(&client), &url).await, latest);
    }

    #[tokio::test]
    async fn 둘_다_안_되면_none() {
        let (_lcu, dd, client) = servers(None, ResponseTemplate::new(500)).await;
        let url = format!("{}/api/versions.json", dd.uri());
        assert_eq!(game_version(Some(&client), &url).await, None);
    }

    /// `pnpm mock:lcu` 를 켠 채 `cargo test -- --ignored` 로 실행
    #[tokio::test]
    #[ignore = "pnpm mock:lcu 가 켜져 있어야 한다"]
    async fn mock_lcu_에서_패치_버전을_읽는다() {
        let path = std::env::temp_dir().join("lol-air-mock").join("lockfile");
        let content = std::fs::read_to_string(path).expect("mock lockfile");
        let credentials = crate::lcu::credentials::parse_lockfile(&content).unwrap();
        let client = LcuClient::connect(&credentials).unwrap();
        assert_eq!(
            game_version(Some(&client), "http://127.0.0.1:9/never").await,
            Some(GameVersion {
                version: "16.24".into(),
                latest: false
            })
        );
    }
}
