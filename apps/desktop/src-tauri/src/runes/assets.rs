//! 룬·챔피언 이름과 아이콘. `/lol-game-data/assets/v1/*.json` 은 실제 클라이언트로 확인 필요.

use std::collections::HashMap;

use serde::Deserialize;
use serde_json::Value;

const ASSETS_PREFIX: &str = "/lol-game-data/assets/";
const CDRAGON_GAME_DATA: &str =
    "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/";

/// LCU iconPath → CommunityDragon 주소. `/lol-game-data/assets/` 뒤(v1/…, DATA/…)를 소문자로.
/// 모르는 모양이면 None.
pub fn icon_url(icon_path: &str) -> Option<String> {
    let rest = icon_path.strip_prefix(ASSETS_PREFIX)?;
    if rest.is_empty() {
        return None;
    }
    Some(format!("{CDRAGON_GAME_DATA}{}", rest.to_lowercase()))
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AssetInfo {
    pub name: String,
    pub icon_url: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawAsset {
    id: Option<i64>,
    name: Option<String>,
    icon_path: Option<String>,
}

/// perks.json(배열) 또는 perkstyles.json({ styles: [...] } 또는 배열) → id 별 이름·아이콘
pub fn parse_asset_map(value: &Value) -> HashMap<i64, AssetInfo> {
    let items = value
        .get("styles")
        .unwrap_or(value)
        .as_array()
        .cloned()
        .unwrap_or_default();
    items
        .into_iter()
        .filter_map(|item| serde_json::from_value::<RawAsset>(item).ok())
        .filter_map(|raw| {
            let id = raw.id?;
            Some((
                id,
                AssetInfo {
                    name: raw.name.unwrap_or_default(),
                    icon_url: raw.icon_path.as_deref().and_then(icon_url),
                },
            ))
        })
        .collect()
}

/// champion-summary.json → id 별 이름
pub fn parse_champion_names(value: &Value) -> HashMap<i64, String> {
    parse_asset_map(value)
        .into_iter()
        .filter(|(id, info)| *id > 0 && !info.name.is_empty())
        .map(|(id, info)| (id, info.name))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn 아이콘_경로를_cdragon_주소로() {
        assert_eq!(
            icon_url(
                "/lol-game-data/assets/v1/perk-images/Styles/Domination/Electrocute/Electrocute.png"
            )
            .as_deref(),
            Some(
                "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/perk-images/styles/domination/electrocute/electrocute.png"
            )
        );
        assert_eq!(
            icon_url("/lol-game-data/assets/DATA/Spells/Icons2D/Summoner_flash.png").as_deref(),
            Some(
                "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/data/spells/icons2d/summoner_flash.png"
            )
        );
        assert_eq!(icon_url("/other/path.png"), None);
        assert_eq!(icon_url(""), None);
    }

    #[test]
    fn 룬_목록과_스타일_목록() {
        let perks = json!([
            { "id": 8112, "name": "감전", "iconPath": "/lol-game-data/assets/v1/perk-images/Styles/Domination/Electrocute/Electrocute.png" },
            { "id": 5008, "name": "적응형 능력치" },
            { "name": "id 없음" }
        ]);
        let map = parse_asset_map(&perks);
        assert_eq!(map.len(), 2);
        assert_eq!(map[&8112].name, "감전");
        assert!(
            map[&8112]
                .icon_url
                .as_deref()
                .unwrap()
                .ends_with("electrocute.png")
        );
        assert_eq!(map[&5008].icon_url, None);

        let styles = json!({ "schemaVersion": 2, "styles": [{ "id": 8100, "name": "지배", "iconPath": "/lol-game-data/assets/v1/perk-images/Styles/7200_Domination.png" }] });
        assert_eq!(parse_asset_map(&styles)[&8100].name, "지배");
    }

    #[test]
    fn 챔피언_이름() {
        let value =
            json!([{ "id": -1, "name": "없음" }, { "id": 103, "name": "아리", "alias": "Ahri" }]);
        let names = parse_champion_names(&value);
        assert_eq!(names.get(&103).map(String::as_str), Some("아리"));
        assert_eq!(names.get(&-1), None);
    }
}
