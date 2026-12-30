//! 우리 룬 페이지("LOL.AIR 챔피언")에 추천 룬을 쓴다. 사용자 페이지는 건드리지 않는다.
//! 엔드포인트·본문 모양은 실제 클라이언트로 확인 필요.

use crate::error_body::{ErrorKind, serialize_as_error_body};
use reqwest::Method;
use serde_json::{Value, json};
use thiserror::Error;

use crate::lcu::client::LcuClient;
use crate::lcu::error::LcuError;

use super::pages::{PageAction, decide, parse_owned_page_count, parse_pages};
use super::recommended::RecommendedPage;

pub const PAGES_PATH: &str = "/lol-perks/v1/pages";
pub const INVENTORY_PATH: &str = "/lol-perks/v1/inventory";
pub const CURRENT_PAGE_PATH: &str = "/lol-perks/v1/currentpage";

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum RuneError {
    #[error(
        "룬 페이지 칸이 가득 찼어요. 클라이언트에서 페이지 하나를 지우면 LOL.AIR가 쓸 수 있어요."
    )]
    PagesFull,
    #[error("적용할 수 없는 룬이에요")]
    InvalidPerks,
    #[error("챔피언 선택 중이 아니에요")]
    NotInChampSelect,
    #[error("롤 클라이언트 요청 실패: {0}")]
    Lcu(String),
}

impl ErrorKind for RuneError {
    fn kind(&self) -> &'static str {
        match self {
            Self::PagesFull => "pagesFull",
            Self::InvalidPerks => "invalidPerks",
            Self::NotInChampSelect => "notInChampSelect",
            Self::Lcu(_) => "lcu",
        }
    }
}

serialize_as_error_body!(RuneError);

impl From<LcuError> for RuneError {
    fn from(error: LcuError) -> Self {
        Self::Lcu(error.to_string())
    }
}

fn page_body(name: &str, page: &RecommendedPage, id: Option<i64>) -> Value {
    let mut body = json!({
        "name": name,
        "primaryStyleId": page.primary_style_id,
        "subStyleId": page.sub_style_id,
        "selectedPerkIds": page.perk_ids,
        "current": true,
    });
    if let Some(id) = id {
        body["id"] = json!(id);
    }
    body
}

/// 우리 페이지를 고치거나 만들고 현재 페이지로 지정한다. 돌려주는 값은 페이지 id.
pub async fn apply_page(
    client: &LcuClient,
    name: &str,
    page: &RecommendedPage,
) -> Result<i64, RuneError> {
    if !page.is_complete() {
        return Err(RuneError::InvalidPerks);
    }
    let pages = parse_pages(&client.get_json(PAGES_PATH).await?);
    let owned = parse_owned_page_count(&client.get_json(INVENTORY_PATH).await?);

    let page_id = match decide(&pages, owned) {
        PageAction::Full => return Err(RuneError::PagesFull),
        PageAction::Update(id) => {
            let path = format!("{PAGES_PATH}/{id}");
            client
                .send_json(Method::PUT, &path, &page_body(name, page, Some(id)))
                .await?;
            id
        }
        PageAction::Create => {
            let created = client
                .send_json(Method::POST, PAGES_PATH, &page_body(name, page, None))
                .await?;
            created
                .get("id")
                .and_then(Value::as_i64)
                .ok_or_else(|| RuneError::Lcu("만든 페이지 id 를 받지 못했어요".into()))?
        }
    };
    client
        .send_json(Method::PUT, CURRENT_PAGE_PATH, &json!(page_id))
        .await?;
    Ok(page_id)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::lcu::credentials::Credentials;
    use wiremock::matchers::{body_partial_json, method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    fn ari_page() -> RecommendedPage {
        RecommendedPage {
            primary_style_id: 8100,
            sub_style_id: 8200,
            perk_ids: vec![8112, 8126, 8138, 8135, 8226, 8210, 5008, 5008, 5001],
        }
    }

    async fn fake_lcu(pages: Value, owned: i64) -> (MockServer, LcuClient) {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(PAGES_PATH))
            .respond_with(ResponseTemplate::new(200).set_body_json(pages))
            .mount(&server)
            .await;
        Mock::given(method("GET"))
            .and(path(INVENTORY_PATH))
            .respond_with(
                ResponseTemplate::new(200).set_body_json(json!({ "ownedPageCount": owned })),
            )
            .mount(&server)
            .await;
        let credentials = Credentials {
            port: 0,
            token: "t".into(),
        };
        let client = LcuClient::with_base_url(&server.uri(), &credentials).unwrap();
        (server, client)
    }

    fn user_pages() -> Value {
        json!([
            { "id": 50, "name": "기본 페이지", "isEditable": false, "isDeletable": false },
            { "id": 1, "name": "내 아리", "isEditable": true, "isDeletable": true }
        ])
    }

    #[tokio::test]
    async fn 빈_칸이_있으면_만들고_현재_페이지로() {
        let (server, client) = fake_lcu(user_pages(), 2).await;
        Mock::given(method("POST"))
            .and(path(PAGES_PATH))
            .and(body_partial_json(json!({
                "name": "LOL.AIR 아리", "primaryStyleId": 8100, "subStyleId": 8200,
                "selectedPerkIds": [8112, 8126, 8138, 8135, 8226, 8210, 5008, 5008, 5001]
            })))
            .respond_with(
                ResponseTemplate::new(200)
                    .set_body_json(json!({ "id": 77, "name": "LOL.AIR 아리" })),
            )
            .expect(1)
            .mount(&server)
            .await;
        Mock::given(method("PUT"))
            .and(path(CURRENT_PAGE_PATH))
            .and(body_partial_json(json!(77)))
            .respond_with(ResponseTemplate::new(204))
            .expect(1)
            .mount(&server)
            .await;
        Mock::given(method("PUT"))
            .and(path("/lol-perks/v1/pages/1"))
            .respond_with(ResponseTemplate::new(200))
            .expect(0)
            .mount(&server)
            .await;

        assert_eq!(
            apply_page(&client, "LOL.AIR 아리", &ari_page())
                .await
                .unwrap(),
            77
        );
    }

    #[tokio::test]
    async fn 우리_페이지가_있으면_그것만_고친다() {
        let pages = json!([
            { "id": 1, "name": "내 아리", "isEditable": true, "isDeletable": true },
            { "id": 9, "name": "LOL.AIR 신드라", "isEditable": true, "isDeletable": true }
        ]);
        let (server, client) = fake_lcu(pages, 2).await;
        Mock::given(method("PUT"))
            .and(path("/lol-perks/v1/pages/9"))
            .and(body_partial_json(
                json!({ "id": 9, "name": "LOL.AIR 아리", "primaryStyleId": 8100 }),
            ))
            .respond_with(ResponseTemplate::new(201))
            .expect(1)
            .mount(&server)
            .await;
        Mock::given(method("PUT"))
            .and(path(CURRENT_PAGE_PATH))
            .respond_with(ResponseTemplate::new(204))
            .expect(1)
            .mount(&server)
            .await;
        Mock::given(method("POST"))
            .and(path(PAGES_PATH))
            .respond_with(ResponseTemplate::new(200))
            .expect(0)
            .mount(&server)
            .await;
        Mock::given(method("PUT"))
            .and(path("/lol-perks/v1/pages/1"))
            .respond_with(ResponseTemplate::new(200))
            .expect(0)
            .mount(&server)
            .await;

        assert_eq!(
            apply_page(&client, "LOL.AIR 아리", &ari_page())
                .await
                .unwrap(),
            9
        );
    }

    #[tokio::test]
    async fn 칸이_가득_차면_아무것도_보내지_않는다() {
        let (server, client) = fake_lcu(user_pages(), 1).await;
        Mock::given(method("POST"))
            .respond_with(ResponseTemplate::new(200))
            .expect(0)
            .mount(&server)
            .await;
        Mock::given(method("PUT"))
            .respond_with(ResponseTemplate::new(200))
            .expect(0)
            .mount(&server)
            .await;
        Mock::given(method("DELETE"))
            .respond_with(ResponseTemplate::new(200))
            .expect(0)
            .mount(&server)
            .await;

        assert!(matches!(
            apply_page(&client, "LOL.AIR 아리", &ari_page()).await,
            Err(RuneError::PagesFull)
        ));
    }

    #[tokio::test]
    async fn 룬이_9개가_아니면_요청하지_않는다() {
        let (server, client) = fake_lcu(user_pages(), 5).await;
        Mock::given(method("POST"))
            .respond_with(ResponseTemplate::new(200))
            .expect(0)
            .mount(&server)
            .await;
        let mut page = ari_page();
        page.perk_ids.truncate(6);
        assert!(matches!(
            apply_page(&client, "LOL.AIR 아리", &page).await,
            Err(RuneError::InvalidPerks)
        ));
    }

    #[test]
    fn 오류_문구() {
        assert_eq!(
            RuneError::PagesFull.to_string(),
            "룬 페이지 칸이 가득 찼어요. 클라이언트에서 페이지 하나를 지우면 LOL.AIR가 쓸 수 있어요."
        );
    }

    /// `pnpm mock:lcu` 를 켠 채 `cargo test -- --ignored` 로 실행: 실제 TLS 로 우리 페이지를 만들고 고친다
    #[tokio::test]
    #[ignore = "pnpm mock:lcu 가 켜져 있어야 한다"]
    async fn mock_lcu_에_우리_페이지를_만들고_고친다() {
        let path = std::env::temp_dir().join("lol-air-mock").join("lockfile");
        let content = std::fs::read_to_string(path).expect("mock lockfile");
        let credentials = crate::lcu::credentials::parse_lockfile(&content).unwrap();
        let client = LcuClient::connect(&credentials).unwrap();

        let first = apply_page(&client, "LOL.AIR 테스트", &ari_page())
            .await
            .unwrap();
        let second = apply_page(&client, "LOL.AIR 테스트2", &ari_page())
            .await
            .unwrap();
        assert_eq!(first, second, "두 번째는 같은 페이지를 고친다");
    }

    #[test]
    fn 오류는_kind_와_전체_문구로_나간다() {
        assert_eq!(
            serde_json::to_value(RuneError::PagesFull).unwrap(),
            json!({
                "kind": "pagesFull",
                "message": "룬 페이지 칸이 가득 찼어요. 클라이언트에서 페이지 하나를 지우면 LOL.AIR가 쓸 수 있어요."
            })
        );
        assert_eq!(
            serde_json::to_value(RuneError::Lcu("x".into())).unwrap(),
            json!({ "kind": "lcu", "message": "롤 클라이언트 요청 실패: x" })
        );
    }
}
