//! 업데이트 내역: GitHub 공개 릴리스 최근 5개(인증 없음, 시간당 60회 제한이라 앱 실행 중 캐시).
//! 노트 마크다운은 화면이 순수 함수로 글자만 뽑는다(여기서는 그대로 넘김).

use std::time::Duration;

use serde::{Deserialize, Serialize};
use thiserror::Error;
use tokio::sync::Mutex;

use crate::error_body::{ErrorKind, serialize_as_error_body};

pub const GITHUB_RELEASES: &str =
    "https://api.github.com/repos/devwoodie/lol-air/releases?per_page=5";
/// "GitHub에서 전체 보기" 가 여는 주소 (화면이 주소를 정하지 않게 고정)
pub const RELEASES_PAGE: &str = "https://github.com/devwoodie/lol-air/releases";
const TIMEOUT: Duration = Duration::from_secs(10);

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Release {
    pub tag_name: String,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub draft: bool,
    #[serde(default)]
    pub prerelease: bool,
    #[serde(default)]
    pub published_at: Option<String>,
    #[serde(default)]
    pub body: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum ReleaseNotesError {
    #[error("업데이트 내역을 불러오지 못했어요")]
    Unavailable,
}

impl ErrorKind for ReleaseNotesError {
    fn kind(&self) -> &'static str {
        "unavailable"
    }
}

serialize_as_error_body!(ReleaseNotesError);

/// 공개된 정식 릴리스만 (드래프트·프리릴리스 제외)
pub fn published(releases: Vec<Release>) -> Vec<Release> {
    releases
        .into_iter()
        .filter(|release| !release.draft && !release.prerelease)
        .collect()
}

pub async fn fetch(url: &str) -> Result<Vec<Release>, ReleaseNotesError> {
    let http = reqwest::Client::builder()
        .timeout(TIMEOUT)
        // GitHub API 는 User-Agent 가 없으면 거절한다
        .user_agent("LOL.AIR")
        .build()
        .map_err(|_| ReleaseNotesError::Unavailable)?;
    let response = http
        .get(url)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|_| ReleaseNotesError::Unavailable)?
        .error_for_status()
        .map_err(|_| ReleaseNotesError::Unavailable)?;
    let releases: Vec<Release> = response
        .json()
        .await
        .map_err(|_| ReleaseNotesError::Unavailable)?;
    Ok(published(releases))
}

/// 앱 실행 중 한 번 받은 목록. 실패는 캐시하지 않는다(다시 시도하면 다시 받음)
#[derive(Default)]
pub struct ReleaseNotesState {
    cached: Mutex<Option<Vec<Release>>>,
}

impl ReleaseNotesState {
    pub async fn list(&self, url: &str) -> Result<Vec<Release>, ReleaseNotesError> {
        let mut cached = self.cached.lock().await;
        if let Some(releases) = cached.as_ref() {
            return Ok(releases.clone());
        }
        let releases = fetch(url).await?;
        *cached = Some(releases.clone());
        Ok(releases)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use wiremock::matchers::{header_exists, method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    fn release(tag: &str, draft: bool, prerelease: bool) -> serde_json::Value {
        json!({
            "tag_name": tag, "name": format!("LOL.AIR {tag}"), "draft": draft,
            "prerelease": prerelease, "published_at": "2026-12-31T02:45:51Z",
            "body": "### 고친 것\n* 무엇", "assets": []
        })
    }

    #[tokio::test]
    async fn 공개_릴리스만_받고_캐시한다() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/releases"))
            .and(header_exists("user-agent"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!([
                release("v1.0.2", true, false),
                release("v1.1.0-beta.1", false, true),
                release("v1.0.1", false, false),
                release("v1.0.0", false, false),
            ])))
            .expect(1)
            .mount(&server)
            .await;
        let state = ReleaseNotesState::default();
        let url = format!("{}/releases", server.uri());
        let first = state.list(&url).await.unwrap();
        assert_eq!(
            first
                .iter()
                .map(|r| r.tag_name.as_str())
                .collect::<Vec<_>>(),
            ["v1.0.1", "v1.0.0"]
        );
        // 두 번째는 캐시 (expect(1))
        assert_eq!(state.list(&url).await.unwrap(), first);
    }

    #[tokio::test]
    async fn 실패는_캐시하지_않고_다시_시도하면_다시_받는다() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .respond_with(ResponseTemplate::new(403))
            .up_to_n_times(1)
            .mount(&server)
            .await;
        Mock::given(method("GET"))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(json!([release("v1.0.1", false, false)])),
            )
            .mount(&server)
            .await;
        let state = ReleaseNotesState::default();
        let url = format!("{}/releases", server.uri());
        assert_eq!(state.list(&url).await, Err(ReleaseNotesError::Unavailable));
        assert_eq!(state.list(&url).await.unwrap().len(), 1);
    }

    #[test]
    fn 오류는_kind_와_문구로() {
        assert_eq!(
            serde_json::to_value(ReleaseNotesError::Unavailable).unwrap(),
            json!({ "kind": "unavailable", "message": "업데이트 내역을 불러오지 못했어요" })
        );
    }
}
