//! 추천 룬 페이지 파싱. `/lol-perks/v1/recommended-pages/...` 응답 모양은 실제 클라이언트로 확인 필요라 두 모양을 다 받는다.
//! - perks: [{ id, ... }] + primaryPerkStyleId / secondaryPerkStyleId
//! - selectedPerkIds: [id] + primaryStyleId / subStyleId
//!
//! 추천 스펠 summonerSpellIds: [id, id] 도 함께 온다(비공식 스키마 기준, 실제 클라이언트로 확인 필요).

use serde::Deserialize;
use serde_json::Value;

use crate::spells::SpellPair;

pub const MAX_RECOMMENDATIONS: usize = 3;
/// 핵심 1 + 주 3 + 보조 2 + 파편 3
pub const PAGE_PERK_COUNT: usize = 9;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RecommendedPage {
    pub primary_style_id: i64,
    pub sub_style_id: i64,
    pub perk_ids: Vec<i64>,
    /// 추천 스펠 (서로 다른 두 개일 때만)
    pub spells: Option<SpellPair>,
}

impl RecommendedPage {
    /// 페이지로 만들 수 있는 모양인지 (9개)
    pub fn is_complete(&self) -> bool {
        self.perk_ids.len() == PAGE_PERK_COUNT && self.primary_style_id > 0 && self.sub_style_id > 0
    }

    pub fn keystone_id(&self) -> Option<i64> {
        self.perk_ids.first().copied()
    }
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawPerk {
    id: Option<i64>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawRecommended {
    primary_perk_style_id: Option<i64>,
    secondary_perk_style_id: Option<i64>,
    primary_style_id: Option<i64>,
    sub_style_id: Option<i64>,
    perks: Option<Vec<RawPerk>>,
    selected_perk_ids: Option<Vec<i64>>,
    /// 모양이 달라도 룬은 쓸 수 있게 Value 로 받는다
    summoner_spell_ids: Value,
}

fn parse_spells(value: &Value) -> Option<SpellPair> {
    let [first, second] = value.as_array()?.as_slice() else {
        return None;
    };
    let pair = (first.as_i64()?, second.as_i64()?);
    (pair.0 > 0 && pair.1 > 0 && pair.0 != pair.1).then_some(pair)
}

/// 최대 3개. 알아볼 수 없는 항목은 건너뛴다.
pub fn parse_recommended(value: &Value) -> Vec<RecommendedPage> {
    let Some(items) = value.as_array() else {
        return Vec::new();
    };
    items
        .iter()
        .filter_map(|item| serde_json::from_value::<RawRecommended>(item.clone()).ok())
        .filter_map(to_page)
        .take(MAX_RECOMMENDATIONS)
        .collect()
}

fn to_page(raw: RawRecommended) -> Option<RecommendedPage> {
    let spells = parse_spells(&raw.summoner_spell_ids);
    let perk_ids = match (raw.perks, raw.selected_perk_ids) {
        (Some(perks), _) if !perks.is_empty() => perks.into_iter().filter_map(|p| p.id).collect(),
        (_, Some(ids)) => ids,
        _ => Vec::new(),
    };
    let primary_style_id = raw.primary_perk_style_id.or(raw.primary_style_id)?;
    let sub_style_id = raw.secondary_perk_style_id.or(raw.sub_style_id)?;
    if perk_ids.is_empty() {
        return None;
    }
    Some(RecommendedPage {
        primary_style_id,
        sub_style_id,
        perk_ids,
        spells,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const PERKS: [i64; 9] = [8112, 8126, 8138, 8135, 8226, 8210, 5008, 5008, 5001];

    #[test]
    fn perks_객체_모양() {
        let value = json!([{
            "primaryPerkStyleId": 8100,
            "secondaryPerkStyleId": 8200,
            "perks": PERKS.iter().map(|id| json!({ "id": id, "name": "x" })).collect::<Vec<_>>(),
            "keystone": { "id": 8112 }
        }]);
        assert_eq!(
            parse_recommended(&value),
            vec![RecommendedPage {
                primary_style_id: 8100,
                sub_style_id: 8200,
                perk_ids: PERKS.to_vec(),
                spells: None,
            }]
        );
    }

    #[test]
    fn selected_perk_ids_모양() {
        let value =
            json!([{ "primaryStyleId": 8200, "subStyleId": 8300, "selectedPerkIds": PERKS }]);
        let pages = parse_recommended(&value);
        assert_eq!(pages[0].primary_style_id, 8200);
        assert_eq!(pages[0].sub_style_id, 8300);
        assert_eq!(pages[0].perk_ids, PERKS.to_vec());
        assert!(pages[0].is_complete());
        assert_eq!(pages[0].keystone_id(), Some(8112));
    }

    #[test]
    fn 추천_스펠() {
        let spells = |ids: Value| {
            let pages = parse_recommended(&json!([{
                "primaryStyleId": 8100, "subStyleId": 8200, "selectedPerkIds": PERKS, "summonerSpellIds": ids
            }]));
            assert_eq!(pages.len(), 1, "스펠이 이상해도 룬은 쓴다");
            pages[0].spells
        };
        assert_eq!(spells(json!([4, 12])), Some((4, 12)));
        for wrong in [
            json!([]),
            json!([4]),
            json!([4, 12, 14]),
            json!([4, 4]),
            json!([0, 4]),
            json!("4,12"),
            Value::Null,
        ] {
            assert_eq!(spells(wrong), None);
        }
    }

    #[test]
    fn 최대_3개() {
        let page = json!({ "primaryStyleId": 8100, "subStyleId": 8200, "selectedPerkIds": PERKS });
        let value = json!([page, page, page, page]);
        assert_eq!(parse_recommended(&value).len(), MAX_RECOMMENDATIONS);
    }

    #[test]
    fn 파편이_빠지면_불완전() {
        let value =
            json!([{ "primaryStyleId": 8100, "subStyleId": 8200, "selectedPerkIds": &PERKS[..6] }]);
        let pages = parse_recommended(&value);
        assert_eq!(pages.len(), 1);
        assert!(!pages[0].is_complete());
    }

    #[test]
    fn 배열이_아니거나_비면_빈_목록() {
        assert!(parse_recommended(&json!({})).is_empty());
        assert!(parse_recommended(&Value::Null).is_empty());
        assert!(parse_recommended(&json!([{ "foo": 1 }])).is_empty());
    }
}
