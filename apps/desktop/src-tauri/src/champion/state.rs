//! 챔피언 정보·추천 아이템 받기와 캐시(챔피언별, 앱 실행 중).

use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;

use serde_json::Value;
use thiserror::Error;
use tokio::sync::RwLock;

use crate::error_body::{ErrorKind, serialize_as_error_body};
use crate::game_mode::GameMap;
use crate::lcu::client::LcuClient;
use crate::runes::assets::{AssetInfo, parse_asset_map};

use super::details::{ChampionDetails, parse_champion};
use super::items::{ItemBuild, RawItemBuild, build_item_view, parse_item_build};

pub const ITEMS_PATH: &str = "/lol-game-data/assets/v1/items.json";
/// CommunityDragon 게임 파일 (비공식, 패치 때 구조가 바뀔 수 있음)
pub const CDRAGON_CHARACTERS: &str = "https://raw.communitydragon.org/latest/game/data/characters";
const CDRAGON_TIMEOUT: Duration = Duration::from_secs(10);

pub fn champion_path(champion_id: i64) -> String {
    format!("/lol-game-data/assets/v1/champions/{champion_id}.json")
}

#[derive(Debug, Clone, PartialEq, Eq, Error)]
pub enum ChampionError {
    #[error("롤 클라이언트에 연결되어 있지 않습니다")]
    NotConnected,
    #[error("챔피언 정보를 불러오지 못했어요")]
    NotFound,
    #[error("추천 아이템을 불러오지 못했어요")]
    ItemsUnavailable,
}

impl ErrorKind for ChampionError {
    fn kind(&self) -> &'static str {
        match self {
            Self::NotConnected => "notConnected",
            Self::NotFound => "notFound",
            Self::ItemsUnavailable => "itemsUnavailable",
        }
    }
}

serialize_as_error_body!(ChampionError);

pub async fn fetch_details(
    client: &LcuClient,
    champion_id: i64,
) -> Result<ChampionDetails, ChampionError> {
    let value = client
        .get_json(&champion_path(champion_id))
        .await
        .map_err(|_| ChampionError::NotFound)?;
    parse_champion(&value).ok_or(ChampionError::NotFound)
}

async fn fetch_bin(cdragon_base: &str, alias: &str) -> Option<Value> {
    let alias = alias.to_lowercase();
    if alias.is_empty() {
        return None;
    }
    let url = format!("{cdragon_base}/{alias}/{alias}.bin.json");
    let http = reqwest::Client::builder()
        .timeout(CDRAGON_TIMEOUT)
        .build()
        .ok()?;
    http.get(url)
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?
        .json()
        .await
        .ok()
}

/// 받아 둔 챔피언 정보·아이템 이름·추천 아이템
#[derive(Default)]
pub struct ChampionState {
    details: RwLock<HashMap<i64, ChampionDetails>>,
    /// 아이템 id 묶음만 둔다. 이름은 보여 줄 때마다 붙인다(이름표를 못 받은 결과가 남지 않게)
    builds: RwLock<HashMap<(i64, GameMap, String), Arc<RawItemBuild>>>,
    items: RwLock<Option<Arc<HashMap<i64, AssetInfo>>>>,
}

impl ChampionState {
    pub async fn details(
        &self,
        client: &LcuClient,
        champion_id: i64,
    ) -> Result<ChampionDetails, ChampionError> {
        if let Some(found) = self.details.read().await.get(&champion_id) {
            return Ok(found.clone());
        }
        let details = fetch_details(client, champion_id).await?;
        self.details
            .write()
            .await
            .insert(champion_id, details.clone());
        Ok(details)
    }

    /// 아이템 이름·아이콘. 못 받았으면 None 이고 다음에 다시 시도한다
    pub async fn item_names(&self, client: &LcuClient) -> Option<Arc<HashMap<i64, AssetInfo>>> {
        if let Some(items) = self.items.read().await.clone() {
            return Some(items);
        }
        let items = Arc::new(parse_asset_map(&client.get_json(ITEMS_PATH).await.ok()?));
        if items.is_empty() {
            return None;
        }
        *self.items.write().await = Some(items.clone());
        Some(items)
    }

    /// 맵(협곡·칼바람)에 맞는 추천 아이템. 챔피언·맵·포지션별로 캐시한다.
    /// 칼바람은 포지션을 쓰지 않는다. 그 맵 추천이 없으면 빈 묶음.
    pub async fn item_build(
        &self,
        client: &LcuClient,
        champion_id: i64,
        position: Option<&str>,
        map: GameMap,
        cdragon_base: &str,
    ) -> Result<ItemBuild, ChampionError> {
        let position = position.filter(|_| map.has_positions());
        let key = (champion_id, map, position.unwrap_or_default().to_owned());
        let cached = self.builds.read().await.get(&key).cloned();
        let raw = match cached {
            Some(raw) => raw,
            None => {
                let raw = self
                    .fetch_build(client, champion_id, position, map, cdragon_base)
                    .await?;
                self.builds.write().await.insert(key, raw.clone());
                raw
            }
        };
        Ok(build_item_view(
            &raw,
            self.item_names(client).await.as_deref(),
        ))
    }

    async fn fetch_build(
        &self,
        client: &LcuClient,
        champion_id: i64,
        position: Option<&str>,
        map: GameMap,
        cdragon_base: &str,
    ) -> Result<Arc<RawItemBuild>, ChampionError> {
        let details = self.details(client, champion_id).await?;
        let bin = fetch_bin(cdragon_base, &details.alias)
            .await
            .ok_or(ChampionError::ItemsUnavailable)?;
        parse_item_build(&bin, position, map)
            .map(Arc::new)
            .ok_or(ChampionError::ItemsUnavailable)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::lcu::credentials::Credentials;
    use serde_json::json;
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    const AHRI_CHAMPION: &str = include_str!("fixtures/ahri_champion.json");
    const AHRI_ITEMS: &str = include_str!("fixtures/ahri_item_recommendations.json");

    async fn lcu(champion: ResponseTemplate) -> (MockServer, LcuClient) {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(champion_path(103)))
            .respond_with(champion)
            .mount(&server)
            .await;
        Mock::given(method("GET"))
            .and(path(ITEMS_PATH))
            .respond_with(ResponseTemplate::new(200).set_body_json(json!([
                { "id": 6655, "name": "루덴의 메아리", "iconPath": "/lol-game-data/assets/ASSETS/Items/Icons2D/6655_Mage_T4_LudensTempest.png" },
                { "id": 2003, "name": "체력 물약" }
            ])))
            // 캐시: 많아야 한 번
            .expect(0..=1)
            .mount(&server)
            .await;
        let credentials = Credentials {
            port: 0,
            token: "t".into(),
        };
        let client = LcuClient::with_base_url(&server.uri(), &credentials).unwrap();
        (server, client)
    }

    fn ahri_ok() -> ResponseTemplate {
        ResponseTemplate::new(200).set_body_raw(AHRI_CHAMPION, "application/json")
    }

    async fn cdragon(bin: ResponseTemplate) -> MockServer {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path("/ahri/ahri.bin.json"))
            .respond_with(bin)
            .expect(1)
            .mount(&server)
            .await;
        server
    }

    #[tokio::test]
    async fn 챔피언_정보를_받고_캐시한다() {
        let (_lcu, client) = lcu(ahri_ok()).await;
        let state = ChampionState::default();
        assert_eq!(state.details(&client, 103).await.unwrap().title, "구미호");
        assert_eq!(state.details(&client, 103).await.unwrap().skills.len(), 5);
    }

    #[tokio::test]
    async fn 챔피언_정보가_없으면_not_found() {
        let (_lcu, client) = lcu(ResponseTemplate::new(404)).await;
        assert_eq!(
            ChampionState::default().details(&client, 103).await,
            Err(ChampionError::NotFound)
        );
    }

    #[tokio::test]
    async fn 추천_아이템을_받아_이름을_붙이고_캐시한다() {
        let (_lcu, client) = lcu(ahri_ok()).await;
        let dragon =
            cdragon(ResponseTemplate::new(200).set_body_raw(AHRI_ITEMS, "application/json")).await;
        let state = ChampionState::default();
        let build = state
            .item_build(
                &client,
                103,
                Some("middle"),
                GameMap::SummonersRift,
                &dragon.uri(),
            )
            .await
            .unwrap();
        assert_eq!(build.stages[0][0].name, "루덴의 메아리");
        assert!(
            build.stages[0][0]
                .icon_url
                .as_deref()
                .unwrap()
                .ends_with("6655_mage_t4_ludenstempest.png")
        );
        assert_eq!(build.starting[0][1].item.name, "체력 물약");
        assert_eq!(build.starting[0][1].count, 2);
        // 두 번째는 캐시 (CommunityDragon·items.json 을 다시 부르지 않는다: expect(1))
        assert_eq!(
            state
                .item_build(
                    &client,
                    103,
                    Some("middle"),
                    GameMap::SummonersRift,
                    &dragon.uri()
                )
                .await
                .unwrap(),
            build
        );
    }

    #[tokio::test]
    async fn 아이템_이름을_못_받았으면_다음에_이름을_붙인다() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(champion_path(103)))
            .respond_with(ahri_ok())
            .mount(&server)
            .await;
        // 처음 한 번은 실패, 다음부터 성공
        Mock::given(method("GET"))
            .and(path(ITEMS_PATH))
            .respond_with(ResponseTemplate::new(500))
            .up_to_n_times(1)
            .mount(&server)
            .await;
        Mock::given(method("GET"))
            .and(path(ITEMS_PATH))
            .respond_with(
                ResponseTemplate::new(200)
                    .set_body_json(json!([{ "id": 6655, "name": "루덴의 메아리" }])),
            )
            .mount(&server)
            .await;
        let credentials = Credentials {
            port: 0,
            token: "t".into(),
        };
        let client = LcuClient::with_base_url(&server.uri(), &credentials).unwrap();
        // 게임 파일은 한 번만 받는다: expect(1)
        let dragon =
            cdragon(ResponseTemplate::new(200).set_body_raw(AHRI_ITEMS, "application/json")).await;
        let state = ChampionState::default();
        let rift = GameMap::SummonersRift;
        let first = state
            .item_build(&client, 103, Some("middle"), rift, &dragon.uri())
            .await
            .unwrap();
        assert!(!first.names_ready);
        assert_eq!(first.stages[0][0].name, "");
        let second = state
            .item_build(&client, 103, Some("middle"), rift, &dragon.uri())
            .await
            .unwrap();
        assert!(second.names_ready);
        assert_eq!(second.stages[0][0].name, "루덴의 메아리");
    }

    #[tokio::test]
    async fn 칼바람이면_칼바람_추천_포지션은_쓰지_않는다() {
        let (_lcu, client) = lcu(ahri_ok()).await;
        let dragon =
            cdragon(ResponseTemplate::new(200).set_body_raw(AHRI_ITEMS, "application/json")).await;
        let state = ChampionState::default();
        let aram = state
            .item_build(
                &client,
                103,
                Some("middle"),
                GameMap::HowlingAbyss,
                &dragon.uri(),
            )
            .await
            .unwrap();
        assert_eq!(aram.starting[0][0].item.id, 3112);
        // 포지션이 달라도 같은 칼바람 캐시 (CommunityDragon 은 한 번: expect(1))
        assert_eq!(
            state
                .item_build(&client, 103, None, GameMap::HowlingAbyss, &dragon.uri())
                .await
                .unwrap(),
            aram
        );
    }

    #[tokio::test]
    async fn 게임_파일을_못_받거나_못_읽으면_불러오지_못함() {
        let (_lcu, client) = lcu(ahri_ok()).await;
        let failing = cdragon(ResponseTemplate::new(500)).await;
        assert_eq!(
            ChampionState::default()
                .item_build(&client, 103, None, GameMap::SummonersRift, &failing.uri())
                .await,
            Err(ChampionError::ItemsUnavailable)
        );
        let changed =
            cdragon(ResponseTemplate::new(200).set_body_json(json!({ "new": "shape" }))).await;
        assert_eq!(
            ChampionState::default()
                .item_build(&client, 103, None, GameMap::SummonersRift, &changed.uri())
                .await,
            Err(ChampionError::ItemsUnavailable)
        );
    }

    #[test]
    fn 오류는_kind_와_문구로() {
        assert_eq!(
            serde_json::to_value(ChampionError::ItemsUnavailable).unwrap(),
            json!({ "kind": "itemsUnavailable", "message": "추천 아이템을 불러오지 못했어요" })
        );
    }

    /// `pnpm mock:lcu` 를 켠 채 `cargo test -- --ignored` 로 실행 (CommunityDragon 에 실제로 요청)
    #[tokio::test]
    #[ignore = "pnpm mock:lcu 가 켜져 있고 인터넷이 되어야 한다"]
    async fn mock_lcu_와_실제_communitydragon_으로_아리_추천_아이템() {
        let lockfile = std::env::temp_dir().join("lol-air-mock").join("lockfile");
        let content = std::fs::read_to_string(lockfile).expect("mock lockfile");
        let credentials = crate::lcu::credentials::parse_lockfile(&content).unwrap();
        let client = LcuClient::connect(&credentials).unwrap();
        let state = ChampionState::default();
        let build = state
            .item_build(
                &client,
                103,
                Some("middle"),
                GameMap::SummonersRift,
                CDRAGON_CHARACTERS,
            )
            .await
            .unwrap();
        assert!(!build.starting.is_empty());
        assert!(!build.stages.is_empty());
        assert!(!build.stages[0][0].name.is_empty());
    }
}
