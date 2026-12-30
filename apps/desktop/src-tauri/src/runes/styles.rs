//! 룬 구조(게임처럼 3열로 보여 주기용). perkstyles.json 의 styles[].slots 를 읽는다.
//! slots[].type: kKeyStone(핵심) / kMixedRegularSplashable(일반) / kStatMod(파편). 실제 클라이언트로 확인 필요.

use std::collections::HashMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use super::assets::{AssetInfo, icon_url};
use super::view::{RuneInfo, info};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum SlotKind {
    Keystone,
    Regular,
    StatMod,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuneSlotView {
    pub kind: SlotKind,
    pub perks: Vec<RuneInfo>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuneStyleView {
    pub id: i64,
    pub name: String,
    pub icon_url: Option<String>,
    pub slots: Vec<RuneSlotView>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawSlot {
    #[serde(rename = "type")]
    kind: String,
    perks: Vec<i64>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawStyle {
    id: Option<i64>,
    name: Option<String>,
    icon_path: Option<String>,
    slots: Vec<RawSlot>,
}

fn slot_kind(raw: &str) -> Option<SlotKind> {
    match raw {
        "kKeyStone" => Some(SlotKind::Keystone),
        "kMixedRegularSplashable" => Some(SlotKind::Regular),
        "kStatMod" => Some(SlotKind::StatMod),
        _ => None,
    }
}

/// perkstyles.json({ styles } 또는 배열) → 스타일별 줄. 모르는 줄 종류는 건너뛴다. 룬 이름은 perks 에서.
pub fn parse_style_tree(value: &Value, perks: &HashMap<i64, AssetInfo>) -> Vec<RuneStyleView> {
    let items = value
        .get("styles")
        .unwrap_or(value)
        .as_array()
        .cloned()
        .unwrap_or_default();
    items
        .into_iter()
        .filter_map(|item| serde_json::from_value::<RawStyle>(item).ok())
        .filter_map(|raw| {
            Some(RuneStyleView {
                id: raw.id?,
                name: raw.name.unwrap_or_default(),
                icon_url: raw.icon_path.as_deref().and_then(icon_url),
                slots: raw
                    .slots
                    .into_iter()
                    .filter_map(|slot| {
                        Some(RuneSlotView {
                            kind: slot_kind(&slot.kind)?,
                            perks: slot.perks.iter().map(|id| info(*id, perks)).collect(),
                        })
                    })
                    .collect(),
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn styles() -> Value {
        json!({ "schemaVersion": 2, "styles": [{
            "id": 8400, "name": "결의", "iconPath": "/lol-game-data/assets/v1/perk-images/Styles/7204_Resolve.png",
            "slots": [
                { "type": "kKeyStone", "slotLabel": "", "perks": [8437, 8439, 8465] },
                { "type": "kMixedRegularSplashable", "perks": [8446, 8463, 8401] },
                { "type": "kMixedRegularSplashable", "perks": [8429, 8444, 8473] },
                { "type": "kMixedRegularSplashable", "perks": [8451, 8453, 8242] },
                { "type": "kStatMod", "perks": [5008, 5005, 5007] },
                { "type": "kStatMod", "perks": [5008, 5010, 5001] },
                { "type": "kStatMod", "perks": [5011, 5013, 5001] },
                { "type": "kSomethingNew", "perks": [1] }
            ]
        }]})
    }

    #[test]
    fn 스타일의_핵심_일반_파편_줄을_읽는다() {
        let perks = HashMap::from([(
            8437,
            AssetInfo {
                name: "착취의 손아귀".into(),
                icon_url: None,
            },
        )]);
        let tree = parse_style_tree(&styles(), &perks);
        assert_eq!(tree.len(), 1);
        let resolve = &tree[0];
        assert_eq!(resolve.id, 8400);
        assert_eq!(resolve.name, "결의");
        assert!(
            resolve
                .icon_url
                .as_deref()
                .unwrap()
                .ends_with("7204_resolve.png")
        );
        let kinds: Vec<SlotKind> = resolve.slots.iter().map(|s| s.kind).collect();
        assert_eq!(
            kinds,
            [
                SlotKind::Keystone,
                SlotKind::Regular,
                SlotKind::Regular,
                SlotKind::Regular,
                SlotKind::StatMod,
                SlotKind::StatMod,
                SlotKind::StatMod
            ]
        );
        assert_eq!(resolve.slots[0].perks[0].name, "착취의 손아귀");
        assert_eq!(resolve.slots[0].perks[1].name, "");
        assert_eq!(
            resolve.slots[6]
                .perks
                .iter()
                .map(|p| p.id)
                .collect::<Vec<_>>(),
            [5011, 5013, 5001]
        );
    }

    #[test]
    fn 배열_모양도_받고_틀리면_빈_목록() {
        let array = styles()["styles"].clone();
        assert_eq!(parse_style_tree(&array, &HashMap::new()).len(), 1);
        assert!(parse_style_tree(&Value::Null, &HashMap::new()).is_empty());
        assert!(parse_style_tree(&json!([{ "name": "id 없음" }]), &HashMap::new()).is_empty());
    }

    #[test]
    fn 화면에는_소문자_카멜로() {
        assert_eq!(
            serde_json::to_value(SlotKind::StatMod).unwrap(),
            json!("statMod")
        );
    }
}
