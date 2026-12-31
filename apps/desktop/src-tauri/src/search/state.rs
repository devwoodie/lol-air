//! 검색 상태: 경기 SQLite 캐시와 이름표. 목록·소환사는 화면(TanStack Query) 메모리 캐시로 충분하다.

use std::path::PathBuf;
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use futures_util::future::join_all;
use serde_json::Value;
use tokio::sync::{Mutex, RwLock};

use crate::matches::view::{Lookups, MatchDetail, MatchSummary};

use super::api::{SearchApi, SearchError};
use super::cache::MatchCache;
use super::convert::{SearchMatch, detail, summary};
use super::names::{GameNames, load};

/// 한 번에 10판 (서버도 10판까지)
pub const PAGE_SIZE: u32 = 10;

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

#[derive(Default)]
pub struct SearchState {
    cache: Mutex<Option<Arc<MatchCache>>>,
    names: RwLock<Option<Arc<GameNames>>>,
}

impl SearchState {
    /// 이미 연 캐시를 쓰거나, 처음이면 path 에 연다. 못 열면 메모리 캐시로
    pub async fn cache(&self, path: Option<PathBuf>) -> Arc<MatchCache> {
        let mut guard = self.cache.lock().await;
        if let Some(cache) = guard.clone() {
            return cache;
        }
        let opened = path
            .and_then(|path| {
                if let Some(dir) = path.parent() {
                    std::fs::create_dir_all(dir).ok()?;
                }
                MatchCache::open(&path).ok()
            })
            .or_else(|| MatchCache::in_memory().ok());
        let cache = Arc::new(opened.expect("SQLite 메모리 캐시는 항상 열린다"));
        *guard = Some(cache.clone());
        cache
    }

    pub async fn names(&self, base: &str) -> Option<Arc<GameNames>> {
        if let Some(names) = self.names.read().await.clone() {
            return Some(names);
        }
        let names = Arc::new(load(base).await?);
        *self.names.write().await = Some(names.clone());
        Some(names)
    }
}

/// 캐시에 있으면 서버 요청 없이, 없으면 받아서 저장
pub async fn load_match(
    api: &SearchApi,
    cache: &MatchCache,
    match_id: &str,
) -> Result<SearchMatch, SearchError> {
    if let Some(found) = cache.get(match_id) {
        return Ok(found);
    }
    let body: Value = api.match_body(match_id).await?;
    // 모양이 다르면 우리 서버가 아니다
    let game: SearchMatch = serde_json::from_value(body).map_err(|_| SearchError::Unreachable)?;
    cache.put(&game, now_ms());
    Ok(game)
}

/// start 부터 10판. 경기 하나를 못 받으면 그 줄만 빼고, 모두 못 받으면 첫 오류
pub async fn match_page(
    api: &SearchApi,
    cache: &MatchCache,
    puuid: &str,
    start: u32,
    lookups: &Lookups<'_>,
) -> Result<Vec<MatchSummary>, SearchError> {
    let ids = api.match_ids(puuid, start, PAGE_SIZE).await?;
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    let results = join_all(ids.iter().map(|id| load_match(api, cache, id))).await;
    let first_error = results.iter().find_map(|r| r.as_ref().err().cloned());
    let rows: Vec<MatchSummary> = results
        .into_iter()
        .filter_map(Result::ok)
        .filter_map(|game| summary(&game, puuid, lookups))
        .collect();
    match (rows.is_empty(), first_error) {
        (true, Some(error)) => Err(error),
        _ => Ok(rows),
    }
}

pub async fn match_detail(
    api: &SearchApi,
    cache: &MatchCache,
    match_id: &str,
    puuid: &str,
    lookups: &Lookups<'_>,
) -> Result<MatchDetail, SearchError> {
    let game = load_match(api, cache, match_id).await?;
    Ok(detail(&game, puuid, lookups))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::search::convert::tests::search_match;
    use serde_json::json;
    use wiremock::matchers::{method, path, query_param};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    async fn server_with(ids: &[&str], expected_match_calls: u64) -> MockServer {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/matches"))
            .and(query_param("puuid", "me"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "matchIds": ids })))
            .mount(&server)
            .await;
        for id in ids {
            Mock::given(method("GET"))
                .and(path(format!("/api/match/{id}")))
                .respond_with(
                    ResponseTemplate::new(200)
                        .set_body_json(serde_json::to_value(search_match(id, "me")).unwrap()),
                )
                .expect(expected_match_calls)
                .mount(&server)
                .await;
        }
        server
    }

    #[tokio::test]
    async fn 열_판을_받고_두_번째는_캐시에서() {
        let server = server_with(&["KR_3", "KR_2", "KR_1"], 1).await;
        let api = SearchApi::new(&server.uri()).unwrap();
        let cache = MatchCache::in_memory().unwrap();
        let lookups = Lookups::default();
        let rows = match_page(&api, &cache, "me", 0, &lookups).await.unwrap();
        assert_eq!(
            rows.iter()
                .map(|r| r.match_id.clone().unwrap())
                .collect::<Vec<_>>(),
            ["KR_3", "KR_2", "KR_1"]
        );
        // 같은 경기는 서버에 다시 묻지 않는다 (expect(1))
        let again = match_page(&api, &cache, "me", 0, &lookups).await.unwrap();
        assert_eq!(again, rows);
        let view = match_detail(&api, &cache, "KR_2", "me", &lookups)
            .await
            .unwrap();
        assert_eq!(
            view.teams.iter().map(|t| t.players.len()).sum::<usize>(),
            10
        );
    }

    #[tokio::test]
    async fn 경기가_없으면_빈_목록() {
        let server = server_with(&[], 0).await;
        let api = SearchApi::new(&server.uri()).unwrap();
        let rows = match_page(
            &api,
            &MatchCache::in_memory().unwrap(),
            "me",
            20,
            &Lookups::default(),
        )
        .await
        .unwrap();
        assert!(rows.is_empty());
    }

    #[tokio::test]
    async fn 경기를_모두_못_받으면_그_오류() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/matches"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "matchIds": ["KR_1"] })))
            .mount(&server)
            .await;
        Mock::given(method("GET"))
            .and(path("/api/match/KR_1"))
            .respond_with(
                ResponseTemplate::new(429)
                    .set_body_json(json!({ "error": "잠시 후 다시 시도해 주세요" })),
            )
            .mount(&server)
            .await;
        let api = SearchApi::new(&server.uri()).unwrap();
        assert_eq!(
            match_page(
                &api,
                &MatchCache::in_memory().unwrap(),
                "me",
                0,
                &Lookups::default()
            )
            .await,
            Err(SearchError::RateLimited { retry_after: None })
        );
    }

    #[tokio::test]
    async fn 경기_모양이_다르면_서버_연결_오류() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/api/match/KR_1"))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!({ "unexpected": true })))
            .mount(&server)
            .await;
        let api = SearchApi::new(&server.uri()).unwrap();
        assert_eq!(
            load_match(&api, &MatchCache::in_memory().unwrap(), "KR_1").await,
            Err(SearchError::Unreachable)
        );
    }

    #[tokio::test]
    async fn 캐시는_한_번_열고_못_열면_메모리로() {
        let state = SearchState::default();
        let first = state
            .cache(Some(PathBuf::from("/nonexistent-root-dir/x/y.sqlite")))
            .await;
        let second = state.cache(None).await;
        assert!(Arc::ptr_eq(&first, &second));
    }
}
