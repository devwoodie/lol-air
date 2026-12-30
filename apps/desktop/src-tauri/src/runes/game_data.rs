//! 룬·스타일·챔피언·소환사 주문 이름과 아이콘. `/lol-game-data/assets/v1/*.json` 은 실제 클라이언트로 확인 필요.

use std::collections::HashMap;

use crate::lcu::client::LcuClient;

use super::assets::{AssetInfo, parse_asset_map, parse_champion_names};
use super::styles::{RuneStyleView, parse_style_tree};

const PERKS_PATH: &str = "/lol-game-data/assets/v1/perks.json";
const PERK_STYLES_PATH: &str = "/lol-game-data/assets/v1/perkstyles.json";
const CHAMPIONS_PATH: &str = "/lol-game-data/assets/v1/champion-summary.json";
const SPELLS_PATH: &str = "/lol-game-data/assets/v1/summoner-spells.json";

#[derive(Debug, Default)]
pub struct GameData {
    pub perks: HashMap<i64, AssetInfo>,
    pub styles: HashMap<i64, AssetInfo>,
    pub champions: HashMap<i64, String>,
    pub spells: HashMap<i64, AssetInfo>,
    /// 룬 구조(스타일별 핵심·일반·파편 줄)
    pub style_tree: Vec<RuneStyleView>,
}

impl GameData {
    /// 클라이언트 언어로 한 번 받는다. 하나라도 실패하면 None (다음에 다시 시도)
    pub async fn load(client: &LcuClient) -> Option<Self> {
        let perks = client.get_json(PERKS_PATH).await.ok()?;
        let styles = client.get_json(PERK_STYLES_PATH).await.ok()?;
        let champions = client.get_json(CHAMPIONS_PATH).await.ok()?;
        let spells = client.get_json(SPELLS_PATH).await.ok()?;
        let perks = parse_asset_map(&perks);
        Some(Self {
            style_tree: parse_style_tree(&styles, &perks),
            styles: parse_asset_map(&styles),
            champions: parse_champion_names(&champions),
            spells: parse_asset_map(&spells),
            perks,
        })
    }

    pub fn champion_name(&self, champion_id: i64) -> String {
        self.champions
            .get(&champion_id)
            .cloned()
            .unwrap_or_else(|| champion_id.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::runes::styles::SlotKind;

    /// `pnpm mock:lcu` 를 켠 채 `cargo test -- --ignored` 로 실행: 실제(ko_kr) 데이터로 룬 구조를 읽는다
    #[tokio::test]
    #[ignore = "pnpm mock:lcu 가 켜져 있어야 한다"]
    async fn mock_lcu_의_게임_데이터로_룬_구조를_만든다() {
        let path = std::env::temp_dir().join("lol-air-mock").join("lockfile");
        let content = std::fs::read_to_string(path).expect("mock lockfile");
        let credentials = crate::lcu::credentials::parse_lockfile(&content).unwrap();
        let client = LcuClient::connect(&credentials).unwrap();
        let data = GameData::load(&client).await.expect("게임 데이터");
        assert_eq!(data.style_tree.len(), 5);
        let domination = data.style_tree.iter().find(|s| s.id == 8100).unwrap();
        assert_eq!(domination.slots[0].kind, SlotKind::Keystone);
        assert_eq!(domination.slots[0].perks[0].name, "감전");
        assert_eq!(
            domination
                .slots
                .iter()
                .filter(|s| s.kind == SlotKind::StatMod)
                .count(),
            3
        );
    }
}
