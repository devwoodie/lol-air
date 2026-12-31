//! 자동 수락: 지연 뒤 다시 확인해서 아직 응답 전이면 수락한다.

use std::future::Future;
use std::time::Duration;

use crate::lcu::api;
use crate::lcu::client::LcuClient;

use super::ready_check::is_pending;

#[derive(Debug, PartialEq, Eq)]
pub enum AcceptOutcome {
    Accepted,
    /// 그 사이 사용자가 직접 수락·거절했거나 수락 창이 끝남
    Skipped,
    Failed,
}

/// 지연 뒤에 작업을 실행한다.
pub async fn after_delay<F: Future>(delay: Duration, task: F) -> F::Output {
    tokio::time::sleep(delay).await;
    task.await
}

pub async fn accept_if_still_pending(client: &LcuClient) -> AcceptOutcome {
    match api::fetch_ready_check(client).await {
        Ok(Some(ready_check)) if is_pending(&ready_check) => {
            match api::accept_ready_check(client).await {
                Ok(()) => AcceptOutcome::Accepted,
                Err(_) => AcceptOutcome::Failed,
            }
        }
        Ok(_) => AcceptOutcome::Skipped,
        Err(_) => AcceptOutcome::Failed,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::lcu::api::{ACCEPT_READY_CHECK_PATH, READY_CHECK_PATH};
    use crate::lcu::credentials::Credentials;
    use serde_json::json;
    use std::sync::Arc;
    use std::sync::atomic::{AtomicBool, Ordering};
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    async fn fake_lcu(ready_check: ResponseTemplate, accept_calls: u64) -> (MockServer, LcuClient) {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(READY_CHECK_PATH))
            .respond_with(ready_check)
            .mount(&server)
            .await;
        Mock::given(method("POST"))
            .and(path(ACCEPT_READY_CHECK_PATH))
            .respond_with(ResponseTemplate::new(204))
            .expect(accept_calls)
            .mount(&server)
            .await;
        let credentials = Credentials {
            port: 0,
            token: "t".into(),
        };
        let client = LcuClient::with_base_url(&server.uri(), &credentials).unwrap();
        (server, client)
    }

    #[tokio::test]
    async fn 아직_응답_전이면_수락_post() {
        let body = json!({ "state": "InProgress", "playerResponse": "None" });
        let (_server, client) = fake_lcu(ResponseTemplate::new(200).set_body_json(body), 1).await;
        assert_eq!(
            accept_if_still_pending(&client).await,
            AcceptOutcome::Accepted
        );
    }

    #[tokio::test]
    async fn 사용자가_먼저_응답했으면_건드리지_않는다() {
        for response in ["Accepted", "Declined"] {
            let body = json!({ "state": "InProgress", "playerResponse": response });
            let (_server, client) =
                fake_lcu(ResponseTemplate::new(200).set_body_json(body), 0).await;
            assert_eq!(
                accept_if_still_pending(&client).await,
                AcceptOutcome::Skipped
            );
        }
    }

    #[tokio::test]
    async fn 수락_창이_없어졌으면_건드리지_않는다() {
        let (_server, client) = fake_lcu(ResponseTemplate::new(404), 0).await;
        assert_eq!(
            accept_if_still_pending(&client).await,
            AcceptOutcome::Skipped
        );
    }

    #[tokio::test(start_paused = true)]
    async fn 지연이_지나야_실행한다() {
        let done = Arc::new(AtomicBool::new(false));
        let flag = done.clone();
        let task = tokio::spawn(after_delay(Duration::from_secs(2), async move {
            flag.store(true, Ordering::SeqCst);
        }));

        tokio::time::advance(Duration::from_millis(1_999)).await;
        tokio::task::yield_now().await;
        assert!(!done.load(Ordering::SeqCst));

        tokio::time::advance(Duration::from_millis(1)).await;
        task.await.unwrap();
        assert!(done.load(Ordering::SeqCst));
    }

    /// `pnpm mock:lcu` 에서 [r] 로 게임을 잡은 채 `cargo test -- --ignored` 로 실행
    #[tokio::test]
    #[ignore = "pnpm mock:lcu 가 켜져 있고 수락 창이 떠 있어야 한다"]
    async fn mock_lcu_수락_창을_실제_tls_로_수락한다() {
        let path = std::env::temp_dir().join("lol-air-mock").join("lockfile");
        let content = std::fs::read_to_string(path).expect("mock lockfile");
        let credentials = crate::lcu::credentials::parse_lockfile(&content).unwrap();
        let client = LcuClient::connect(&credentials).unwrap();
        assert_eq!(
            accept_if_still_pending(&client).await,
            AcceptOutcome::Accepted
        );
        assert_eq!(
            accept_if_still_pending(&client).await,
            AcceptOutcome::Skipped
        );
    }
}
