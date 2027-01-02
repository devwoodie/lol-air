//! Riot 게임 속 추천 아이템(상점 "추천"과 같은 데이터).
//! 출처: CommunityDragon 게임 파일 `game/data/characters/{alias}/{alias}.bin.json` 의
//! `ItemRecommendationOverrideSet`. 비공식 데이터라 패치 때 구조가 바뀔 수 있어 관대하게 읽는다.

use std::collections::HashMap;

use serde::Serialize;
use serde_json::Value;

use crate::game_mode::GameMap;
use crate::runes::assets::AssetInfo;
use crate::runes::view::{RuneInfo, info};

/// 맵별 모드 이름: 협곡 일반(CLASSIC), 칼바람(ARAM). 해시로 된 특수 모드 이름은 고르지 않는다.
fn mode_name(map: GameMap) -> &'static str {
    match map {
        GameMap::SummonersRift => "CLASSIC",
        // 아수라장 전용 묶음은 확인되지 않아 칼바람 것을 쓴다
        GameMap::HowlingAbyss | GameMap::Mayhem => "ARAM",
    }
}

/// 아이템 id 묶음 (이름 붙이기 전)
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RawItemBuild {
    /// 시작 아이템 조합들. (id, 개수) — 같은 아이템 여러 개는 개수로 묶는다
    pub starting: Vec<Vec<(i64, u32)>>,
    /// 추천 순서 단계별 후보
    pub stages: Vec<Vec<i64>>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemStack {
    pub item: RuneInfo,
    pub count: u32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemBuild {
    pub starting: Vec<Vec<ItemStack>>,
    pub stages: Vec<Vec<RuneInfo>>,
    /// 이름표를 못 받아 이름이 비었으면 false. 화면이 다시 받는다
    pub names_ready: bool,
}

/// "Items/1056" → 1056
pub fn item_id(raw: &str) -> Option<i64> {
    raw.strip_prefix("Items/")?.parse().ok()
}

fn ids(list: Option<&Value>) -> Vec<i64> {
    list.and_then(Value::as_array)
        .map(|items| {
            items
                .iter()
                .filter_map(Value::as_str)
                .filter_map(item_id)
                .collect()
        })
        .unwrap_or_default()
}

/// 이 추천이 그 맵의 기본 모드용인지, 그렇다면 어떤 포지션용인지(없으면 None).
/// 특수 모드용(`mForceOverride`)은 고르지 않는다.
fn map_position(entry: &Value, map: GameMap) -> Option<Option<String>> {
    if entry
        .get("mForceOverride")
        .is_some_and(|force| force.as_bool() != Some(false))
    {
        return None;
    }
    entry
        .get("mOverrideContexts")?
        .as_array()?
        .iter()
        .find(|context| {
            context.get("mMapID").and_then(Value::as_i64) == Some(map.map_id())
                && context.get("mModeNameStringId").and_then(Value::as_str) == Some(mode_name(map))
        })
        .map(|context| {
            context
                .get("mPosition")
                .and_then(Value::as_str)
                .map(str::to_lowercase)
        })
}

fn stack(items: Vec<i64>) -> Vec<(i64, u32)> {
    items
        .into_iter()
        .fold(Vec::new(), |mut stacks: Vec<(i64, u32)>, id| {
            match stacks.iter_mut().find(|(existing, _)| *existing == id) {
                Some((_, count)) => *count += 1,
                None => stacks.push((id, 1)),
            }
            stacks
        })
}

fn dedupe(items: Vec<i64>) -> Vec<i64> {
    items.into_iter().fold(Vec::new(), |mut unique, id| {
        if !unique.contains(&id) {
            unique.push(id);
        }
        unique
    })
}

fn to_raw_build(entry: &Value) -> RawItemBuild {
    let list = |key: &str| {
        entry
            .get(key)
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default()
    };
    RawItemBuild {
        starting: list("StartingItemBundles")
            .iter()
            .map(|bundle| stack(ids(bundle.get("items"))))
            .filter(|bundle| !bundle.is_empty())
            .collect(),
        stages: list("mRecItemRanges")
            .iter()
            .map(|range| dedupe(ids(range.get("items"))))
            .filter(|stage| !stage.is_empty())
            .collect(),
    }
}

/// 그 맵의 추천을 고른다: 협곡은 내 포지션 것이 있으면 그것, 없으면 포지션 없는 것. 칼바람은 포지션 없는 것.
/// 게임 파일 구조를 못 읽으면 None, 읽었지만 이 맵 추천이 없으면 빈 묶음(화면: "추천 아이템이 없어요").
pub fn parse_item_build(bin: &Value, position: Option<&str>, map: GameMap) -> Option<RawItemBuild> {
    let entries: Vec<&Value> = bin
        .as_object()?
        .values()
        .filter(|value| {
            value.get("__type").and_then(Value::as_str) == Some("ItemRecommendationOverrideSet")
        })
        .filter_map(|set| set.get("mOverrides")?.as_array())
        .flatten()
        .collect();
    if entries.is_empty() {
        return None;
    }
    let candidates: Vec<(Option<String>, &Value)> = entries
        .into_iter()
        .filter_map(|entry| Some((map_position(entry, map)?, entry)))
        .collect();
    let wanted = position
        .filter(|_| map.has_positions())
        .map(str::to_lowercase);
    let chosen = candidates
        .iter()
        .find(|(entry_position, _)| wanted.is_some() && *entry_position == wanted)
        .or_else(|| {
            candidates
                .iter()
                .find(|(entry_position, _)| entry_position.is_none())
        });
    Some(
        chosen
            .map(|(_, entry)| to_raw_build(entry))
            .unwrap_or(RawItemBuild {
                starting: Vec::new(),
                stages: Vec::new(),
            }),
    )
}

/// 아이템 이름·아이콘을 붙인다 (모르는 아이템이나 이름표가 없으면 이름 없이)
pub fn build_item_view(raw: &RawItemBuild, names: Option<&HashMap<i64, AssetInfo>>) -> ItemBuild {
    let empty = HashMap::new();
    let items = names.unwrap_or(&empty);
    ItemBuild {
        starting: raw
            .starting
            .iter()
            .map(|bundle| {
                bundle
                    .iter()
                    .map(|(id, count)| ItemStack {
                        item: info(*id, items),
                        count: *count,
                    })
                    .collect()
            })
            .collect(),
        stages: raw
            .stages
            .iter()
            .map(|stage| stage.iter().map(|id| info(*id, items)).collect())
            .collect(),
        names_ready: names.is_some(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const AHRI: &str = include_str!("fixtures/ahri_item_recommendations.json");
    const RIFT: GameMap = GameMap::SummonersRift;
    const ARAM: GameMap = GameMap::HowlingAbyss;

    fn ahri() -> Value {
        serde_json::from_str(AHRI).unwrap()
    }

    #[test]
    fn 아이템_id() {
        assert_eq!(item_id("Items/1056"), Some(1056));
        assert_eq!(item_id("{deadbeef}"), None);
        assert_eq!(item_id("Items/"), None);
    }

    #[test]
    fn 아리_협곡_시작_아이템과_추천_순서() {
        let build = parse_item_build(&ahri(), Some("middle"), RIFT).unwrap();
        assert_eq!(
            build.starting,
            vec![
                vec![(1056, 1), (2003, 2)],
                vec![(1082, 1), (2003, 3)],
                vec![(2033, 1)]
            ]
        );
        assert_eq!(build.stages[0], vec![6655, 6653, 6656]);
        assert_eq!(build.stages[1], vec![3020, 3111, 3158]);
        assert_eq!(build.stages[2], vec![4628, 4645, 3165]);
        assert_eq!(build.stages[3], vec![3157, 3102]);
    }

    #[test]
    fn 내_포지션_추천이_있으면_그것을_쓴다() {
        let support = parse_item_build(&ahri(), Some("utility"), RIFT).unwrap();
        assert_eq!(support.starting[0], vec![(3850, 1), (2003, 2)]);
        // 포지션을 모르면 포지션 없는 협곡 추천
        let unknown = parse_item_build(&ahri(), None, RIFT).unwrap();
        assert_eq!(unknown.starting[0], vec![(1056, 1), (2003, 2)]);
    }

    #[test]
    fn 칼바람은_칼바람_묶음_포지션은_무시() {
        let aram = parse_item_build(&ahri(), Some("middle"), ARAM).unwrap();
        assert_eq!(aram.starting, vec![vec![(3112, 1)], vec![(3802, 1)]]);
        assert_eq!(aram.stages[0], vec![6655, 6653, 6656]);
        assert_eq!(parse_item_build(&ahri(), None, ARAM).unwrap(), aram);
        // 아수라장도 칼바람 묶음
        assert_eq!(
            parse_item_build(&ahri(), None, GameMap::Mayhem).unwrap(),
            aram
        );
    }

    #[test]
    fn 특수_모드_묶음은_고르지_않는다() {
        // 아리 픽스처의 맵 12 해시 모드({ad33a648}, mForceOverride) 아이템은 77xxxx 번대
        let aram = parse_item_build(&ahri(), None, ARAM).unwrap();
        let all: Vec<i64> = aram
            .starting
            .iter()
            .flatten()
            .map(|(id, _)| *id)
            .chain(aram.stages.iter().flatten().copied())
            .collect();
        assert!(all.iter().all(|id| *id < 770_000));
        let forced_only = json!({ "x": { "__type": "ItemRecommendationOverrideSet", "mOverrides": [
            { "mForceOverride": true, "mOverrideContexts": [{ "mMapID": 12, "mModeNameStringId": "ARAM" }], "mRecItemRanges": [{ "items": ["Items/1"] }] }
        ]}});
        assert!(
            parse_item_build(&forced_only, None, ARAM)
                .unwrap()
                .stages
                .is_empty()
        );
    }

    #[test]
    fn 그_맵_추천이_없으면_빈_묶음_구조가_다르면_none() {
        assert!(parse_item_build(&json!({}), None, RIFT).is_none());
        assert!(parse_item_build(&Value::Null, None, ARAM).is_none());
        let aram_only = json!({ "x": { "__type": "ItemRecommendationOverrideSet", "mOverrides": [
            { "mOverrideContexts": [{ "mMapID": 12, "mModeNameStringId": "ARAM" }], "mRecItemRanges": [{ "items": ["Items/1"] }] }
        ]}});
        let rift = parse_item_build(&aram_only, None, RIFT).unwrap();
        assert!(rift.starting.is_empty() && rift.stages.is_empty());
        let rift_only = json!({ "x": { "__type": "ItemRecommendationOverrideSet", "mOverrides": [
            { "mOverrideContexts": [{ "mMapID": 11, "mModeNameStringId": "CLASSIC" }], "mRecItemRanges": [{ "items": ["Items/1"] }] }
        ]}});
        let aram = parse_item_build(&rift_only, None, ARAM).unwrap();
        assert!(aram.starting.is_empty() && aram.stages.is_empty());
    }

    #[test]
    fn 이름과_아이콘을_붙인다() {
        let raw = RawItemBuild {
            starting: vec![vec![(1056, 1), (2003, 2)]],
            stages: vec![vec![6655]],
        };
        let items = HashMap::from([(
            2003,
            AssetInfo {
                name: "체력 물약".into(),
                icon_url: Some("https://x/p.png".into()),
            },
        )]);
        let view = build_item_view(&raw, Some(&items));
        assert_eq!(view.starting[0][1].item.name, "체력 물약");
        assert_eq!(view.starting[0][1].count, 2);
        assert_eq!(view.starting[0][0].item.name, "");
        assert_eq!(view.stages[0][0].id, 6655);
    }
}
