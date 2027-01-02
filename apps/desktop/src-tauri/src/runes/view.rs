//! 화면에 보내는 챔피언 선택·추천 룬 상태 (`get_champ_select`, `champselect://changed`).

use std::collections::HashMap;

use serde::Serialize;

use crate::game_mode::GameMap;

use super::apply::RuneError;
use super::assets::AssetInfo;
use super::champ_select::MyPick;
use super::recommended::RecommendedPage;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuneInfo {
    pub id: i64,
    pub name: String,
    pub icon_url: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecommendationView {
    pub index: usize,
    pub keystone: RuneInfo,
    pub primary_style: RuneInfo,
    pub sub_style: RuneInfo,
    /// 9개 (핵심·주 3·보조 2·파편 3)
    pub perks: Vec<RuneInfo>,
    /// 9개가 다 있어 페이지로 만들 수 있는지
    pub applicable: bool,
}

/// 지금 스펠 두 칸 (D = spell1, F = spell2)
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpellsView {
    pub d: RuneInfo,
    pub f: RuneInfo,
}

#[derive(Debug, Clone, PartialEq, Eq, Default, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChampSelectView {
    /// 챔피언 선택 중인지
    pub active: bool,
    pub champion_id: Option<i64>,
    pub champion_name: Option<String>,
    /// top·jungle·middle·bottom·utility
    pub position: Option<String>,
    /// 지금 게임의 맵 (협곡·칼바람·아수라장). 화면 머리글 배지와 추천 아이템 요청에 쓴다
    pub map: GameMap,
    pub locked: bool,
    pub recommendations: Vec<RecommendationView>,
    /// 지금 우리 페이지에 들어간 추천 번호
    pub applied_index: Option<usize>,
    /// 칸 가득 참·적용 실패 안내
    pub error: Option<RuneError>,
    /// 지금 내 스펠 (D = spell1, F = spell2)
    pub spells: Option<SpellsView>,
}

pub fn info(id: i64, map: &HashMap<i64, AssetInfo>) -> RuneInfo {
    let asset = map.get(&id);
    RuneInfo {
        id,
        name: asset.map(|a| a.name.clone()).unwrap_or_default(),
        icon_url: asset.and_then(|a| a.icon_url.clone()),
    }
}

/// 추천 페이지에 이름·아이콘을 붙인다. 이름을 모르면 빈 이름.
pub fn build_recommendations(
    pages: &[RecommendedPage],
    perks: &HashMap<i64, AssetInfo>,
    styles: &HashMap<i64, AssetInfo>,
) -> Vec<RecommendationView> {
    pages
        .iter()
        .enumerate()
        .map(|(index, page)| RecommendationView {
            index,
            ..build_recommendation_view(page, perks, styles)
        })
        .collect()
}

/// 페이지 하나에 이름·아이콘을 붙인다 (index 는 0, 목록에서 다시 매긴다)
pub fn build_recommendation_view(
    page: &RecommendedPage,
    perks: &HashMap<i64, AssetInfo>,
    styles: &HashMap<i64, AssetInfo>,
) -> RecommendationView {
    RecommendationView {
        index: 0,
        keystone: info(page.keystone_id().unwrap_or_default(), perks),
        primary_style: info(page.primary_style_id, styles),
        sub_style: info(page.sub_style_id, styles),
        perks: page.perk_ids.iter().map(|id| info(*id, perks)).collect(),
        applicable: page.is_complete(),
    }
}

pub fn build_spells_view(spells: (i64, i64), names: &HashMap<i64, AssetInfo>) -> SpellsView {
    SpellsView {
        d: info(spells.0, names),
        f: info(spells.1, names),
    }
}

/// 챔피언이나 포지션이 바뀌어 추천을 다시 받아야 하는지
pub fn needs_refresh(view: &ChampSelectView, pick: &MyPick) -> bool {
    !view.active || view.champion_id != pick.champion_id || view.position != pick.position
}

#[cfg(test)]
mod tests {
    use super::*;

    fn asset(name: &str, icon: Option<&str>) -> AssetInfo {
        AssetInfo {
            name: name.into(),
            icon_url: icon.map(Into::into),
        }
    }

    #[test]
    fn 추천에_이름과_아이콘을_붙인다() {
        let perks = HashMap::from([
            (8112, asset("감전", Some("https://x/e.png"))),
            (5008, asset("적응형", None)),
        ]);
        let styles = HashMap::from([
            (8100, asset("지배", Some("https://x/d.png"))),
            (8200, asset("마법", None)),
        ]);
        let page = RecommendedPage {
            primary_style_id: 8100,
            sub_style_id: 8200,
            perk_ids: vec![8112, 1, 2, 3, 4, 5, 5008, 5008, 5008],
            spells: None,
        };
        let views = build_recommendations(&[page], &perks, &styles);
        assert_eq!(views.len(), 1);
        let view = &views[0];
        assert_eq!(view.index, 0);
        assert_eq!(
            view.keystone,
            RuneInfo {
                id: 8112,
                name: "감전".into(),
                icon_url: Some("https://x/e.png".into())
            }
        );
        assert_eq!(view.primary_style.name, "지배");
        assert_eq!(view.sub_style.name, "마법");
        assert_eq!(view.perks.len(), 9);
        assert_eq!(view.perks[1].name, "");
        assert!(view.applicable);
    }

    #[test]
    fn 불완전한_추천은_적용_불가() {
        let page = RecommendedPage {
            primary_style_id: 8100,
            sub_style_id: 8200,
            perk_ids: vec![8112],
            spells: None,
        };
        let views = build_recommendations(&[page], &HashMap::new(), &HashMap::new());
        assert!(!views[0].applicable);
    }

    #[test]
    fn 챔피언이나_포지션이_바뀌면_다시_받는다() {
        let view = ChampSelectView {
            active: true,
            champion_id: Some(103),
            position: Some("middle".into()),
            ..ChampSelectView::default()
        };
        let pick = |id: Option<i64>, locked: bool, position: Option<&str>| MyPick {
            champion_id: id,
            locked,
            position: position.map(Into::into),
            spells: None,
        };
        assert!(!needs_refresh(
            &view,
            &pick(Some(103), true, Some("middle"))
        ));
        assert!(needs_refresh(&view, &pick(Some(134), true, Some("middle"))));
        assert!(needs_refresh(&view, &pick(Some(103), true, Some("top"))));
        assert!(needs_refresh(
            &ChampSelectView::default(),
            &pick(None, false, None)
        ));
    }

    #[test]
    fn 페이지_하나와_스펠() {
        let perks = HashMap::from([(8214, asset("콩콩이 소환", None))]);
        let styles = HashMap::from([(8200, asset("마법", None))]);
        let page = RecommendedPage {
            primary_style_id: 8200,
            sub_style_id: 8300,
            perk_ids: vec![8214, 2, 3, 4, 5, 6, 7, 8, 9],
            spells: None,
        };
        let view = build_recommendation_view(&page, &perks, &styles);
        assert_eq!(view.keystone.name, "콩콩이 소환");
        assert_eq!(view.primary_style.name, "마법");
        assert!(view.applicable);

        let spells = HashMap::from([
            (4, asset("점멸", Some("https://x/f.png"))),
            (14, asset("점화", None)),
        ]);
        let view = build_spells_view((14, 4), &spells);
        assert_eq!(view.d.name, "점화");
        assert_eq!(view.f.name, "점멸");
        assert_eq!(view.f.icon_url.as_deref(), Some("https://x/f.png"));
    }

    #[test]
    fn 칸_가득_안내가_있는_화면_상태도_message_를_가진다() {
        let view = ChampSelectView {
            error: Some(RuneError::PagesFull),
            ..ChampSelectView::default()
        };
        let value = serde_json::to_value(view).unwrap();
        assert_eq!(value["error"]["kind"], "pagesFull");
        assert!(value["error"]["message"].as_str().unwrap().contains("가득"));
    }
}
