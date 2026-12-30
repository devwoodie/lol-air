//! 검색 화면의 이름·아이콘 (롤에 연결 안 돼도 보이게 CommunityDragon 한국어 데이터에서).
//! LCU `/lol-game-data/assets/v1/*.json` 과 같은 파일이라 같은 파서를 쓴다.

use std::collections::HashMap;
use std::time::Duration;

use serde_json::Value;

use crate::matches::view::Lookups;
use crate::runes::assets::{AssetInfo, parse_asset_map, parse_champion_names};

pub const CDRAGON_KO_KR: &str =
    "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/ko_kr/v1";
const TIMEOUT: Duration = Duration::from_secs(10);

#[derive(Debug, Default)]
pub struct GameNames {
    pub champions: HashMap<i64, String>,
    pub spells: HashMap<i64, AssetInfo>,
    pub perks: HashMap<i64, AssetInfo>,
    pub styles: HashMap<i64, AssetInfo>,
    pub items: HashMap<i64, AssetInfo>,
}

impl GameNames {
    pub fn lookups(&self) -> Lookups<'_> {
        Lookups {
            champions: Some(&self.champions),
            spells: Some(&self.spells),
            perks: Some(&self.perks),
            styles: Some(&self.styles),
            items: Some(&self.items),
        }
    }
}

async fn get(http: &reqwest::Client, base: &str, name: &str) -> Option<Value> {
    http.get(format!("{base}/{name}"))
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?
        .json()
        .await
        .ok()
}

/// 다섯 파일을 받는다. 하나라도 실패하면 None (이름 없이 보여 주고 다음에 다시 시도)
pub async fn load(base: &str) -> Option<GameNames> {
    let http = reqwest::Client::builder().timeout(TIMEOUT).build().ok()?;
    let (champions, spells, perks, styles, items) = tokio::join!(
        get(&http, base, "champion-summary.json"),
        get(&http, base, "summoner-spells.json"),
        get(&http, base, "perks.json"),
        get(&http, base, "perkstyles.json"),
        get(&http, base, "items.json"),
    );
    Some(GameNames {
        champions: parse_champion_names(&champions?),
        spells: parse_asset_map(&spells?),
        perks: parse_asset_map(&perks?),
        styles: parse_asset_map(&styles?),
        items: parse_asset_map(&items?),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use wiremock::matchers::{method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    async fn serve(server: &MockServer, name: &str, body: Value) {
        Mock::given(method("GET"))
            .and(path(format!("/{name}")))
            .respond_with(ResponseTemplate::new(200).set_body_json(body))
            .mount(server)
            .await;
    }

    #[tokio::test]
    async fn 다섯_파일로_이름표를_만든다() {
        let server = MockServer::start().await;
        serve(
            &server,
            "champion-summary.json",
            json!([{ "id": 103, "name": "아리" }]),
        )
        .await;
        serve(
            &server,
            "summoner-spells.json",
            json!([{ "id": 4, "name": "점멸" }]),
        )
        .await;
        serve(
            &server,
            "perks.json",
            json!([{ "id": 8112, "name": "감전" }]),
        )
        .await;
        serve(
            &server,
            "perkstyles.json",
            json!({ "styles": [{ "id": 8200, "name": "마법" }] }),
        )
        .await;
        serve(
            &server,
            "items.json",
            json!([{ "id": 6655, "name": "루덴의 메아리", "iconPath": "/lol-game-data/assets/ASSETS/Items/Icons2D/6655_Mage_T4_LudensTempest.png" }]),
        )
        .await;
        let names = load(&server.uri()).await.unwrap();
        assert_eq!(names.champions[&103], "아리");
        assert_eq!(names.spells[&4].name, "점멸");
        assert_eq!(names.perks[&8112].name, "감전");
        assert_eq!(names.styles[&8200].name, "마법");
        assert!(
            names.items[&6655]
                .icon_url
                .as_deref()
                .unwrap()
                .ends_with("6655_mage_t4_ludenstempest.png")
        );
    }

    #[tokio::test]
    async fn 하나라도_못_받으면_none() {
        let server = MockServer::start().await;
        serve(&server, "champion-summary.json", json!([])).await;
        assert!(load(&server.uri()).await.is_none());
    }
}
