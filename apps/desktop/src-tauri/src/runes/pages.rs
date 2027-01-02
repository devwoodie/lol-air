//! 룬 페이지 판단. "LOL.AIR " 로 시작하는 우리 페이지 하나만 쓴다.
//! 우리 페이지가 없고 칸이 가득 찼을 때만 사용자 페이지 하나에 덮어쓴다(그 뒤로는 그 페이지가 우리 페이지다).
//! `/lol-perks/v1/pages`, `/lol-perks/v1/inventory` 필드는 실제 클라이언트로 확인 필요.

use serde::Deserialize;
use serde_json::Value;

pub const PAGE_NAME_PREFIX: &str = "LOL.AIR ";
/// 클라이언트 페이지 이름 길이 제한 (확인 필요)
pub const MAX_PAGE_NAME_CHARS: usize = 25;

#[derive(Debug, Clone, PartialEq, Eq, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct RunePage {
    pub id: i64,
    pub name: String,
    pub is_editable: bool,
    pub is_deletable: bool,
    /// 지금 쓰는 페이지
    pub current: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub enum PageAction {
    /// 이 페이지에 쓴다 (우리 페이지, 칸이 가득 찼으면 사용자 페이지)
    Update(i64),
    /// 빈 칸에 새로 만든다
    Create,
    /// 칸이 가득 찼고 덮어쓸 수 있는 페이지도 없다
    Full,
}

/// "LOL.AIR {챔피언}" (넘치면 자른다)
pub fn page_name(champion_name: &str) -> String {
    format!("{PAGE_NAME_PREFIX}{champion_name}")
        .chars()
        .take(MAX_PAGE_NAME_CHARS)
        .collect()
}

pub fn is_our_page(page: &RunePage) -> bool {
    page.is_editable && page.name.starts_with(PAGE_NAME_PREFIX)
}

/// 칸이 가득 찼을 때 덮어쓸 사용자 페이지: 지금 쓰는 페이지, 그게 기본 제공이면 마지막 페이지
pub fn overwrite_target(pages: &[RunePage]) -> Option<i64> {
    let usable = |page: &&RunePage| page.is_editable && page.is_deletable;
    pages
        .iter()
        .filter(usable)
        .find(|page| page.current)
        .or_else(|| pages.iter().rfind(usable))
        .map(|page| page.id)
}

/// 우리 페이지가 있으면 고치고, 없으면 빈 칸에 만들고, 칸이 가득 찼으면 사용자 페이지에 덮어쓴다.
/// 칸 수를 모르면(None) 먼저 만들어 본다.
/// 칸은 지울 수 있는(사용자가 만든) 페이지 수로 센다. 기본 제공 페이지는 칸을 차지하지 않는다.
pub fn decide(pages: &[RunePage], owned_page_count: Option<i64>) -> PageAction {
    if let Some(ours) = pages.iter().find(|page| is_our_page(page)) {
        return PageAction::Update(ours.id);
    }
    let used = pages.iter().filter(|page| page.is_deletable).count();
    let has_room =
        owned_page_count.is_none_or(|owned| i64::try_from(used).unwrap_or(i64::MAX) < owned);
    if has_room {
        return PageAction::Create;
    }
    overwrite_target(pages).map_or(PageAction::Full, PageAction::Update)
}

pub fn parse_pages(value: &Value) -> Vec<RunePage> {
    serde_json::from_value(value.clone()).unwrap_or_default()
}

/// inventory 의 ownedPageCount (없으면 None)
pub fn parse_owned_page_count(value: &Value) -> Option<i64> {
    value.get("ownedPageCount").and_then(Value::as_i64)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn page(id: i64, name: &str, editable: bool) -> RunePage {
        RunePage {
            id,
            name: name.into(),
            is_editable: editable,
            is_deletable: editable,
            current: false,
        }
    }

    fn current(page: RunePage) -> RunePage {
        RunePage {
            current: true,
            ..page
        }
    }

    #[test]
    fn 페이지_이름() {
        assert_eq!(page_name("아리"), "LOL.AIR 아리");
        let long = page_name("아주아주아주아주아주아주아주아주긴이름");
        assert!(long.starts_with("LOL.AIR "));
        assert_eq!(long.chars().count(), MAX_PAGE_NAME_CHARS);
    }

    #[test]
    fn 우리_페이지는_이름과_편집_가능으로_알아본다() {
        assert!(is_our_page(&page(1, "LOL.AIR 아리", true)));
        assert!(!is_our_page(&page(1, "LOL.AIR 아리", false)));
        assert!(!is_our_page(&page(1, "내 아리 룬", true)));
        assert!(!is_our_page(&page(1, "LOL.AIRx", true)));
    }

    #[test]
    fn 우리_페이지가_있으면_고친다() {
        let pages = [
            page(10, "기본 1", false),
            page(1, "내 페이지", true),
            page(2, "LOL.AIR 아리", true),
        ];
        assert_eq!(decide(&pages, Some(2)), PageAction::Update(2));
    }

    #[test]
    fn 없고_빈_칸이_있으면_만든다() {
        let pages = [page(10, "기본 1", false), page(1, "내 페이지", true)];
        assert_eq!(decide(&pages, Some(2)), PageAction::Create);
    }

    #[test]
    fn 칸이_가득_차면_지금_쓰는_사용자_페이지에_덮어쓴다() {
        let pages = [
            page(10, "기본 1", false),
            current(page(1, "내 페이지", true)),
            page(2, "두번째", true),
        ];
        assert_eq!(decide(&pages, Some(2)), PageAction::Update(1));
    }

    #[test]
    fn 지금_페이지가_기본_제공이면_마지막_사용자_페이지에_덮어쓴다() {
        let pages = [
            current(page(10, "기본 1", false)),
            page(1, "내 페이지", true),
            page(2, "두번째", true),
        ];
        assert_eq!(decide(&pages, Some(2)), PageAction::Update(2));
    }

    #[test]
    fn 가득_차도_우리_페이지가_있으면_사용자_페이지는_안_건드린다() {
        let pages = [
            current(page(1, "내 페이지", true)),
            page(2, "LOL.AIR 아리", true),
        ];
        assert_eq!(decide(&pages, Some(2)), PageAction::Update(2));
    }

    #[test]
    fn 덮어쓸_페이지도_없으면_적용할_수_없다() {
        assert_eq!(decide(&[], Some(0)), PageAction::Full);
        assert_eq!(
            decide(&[current(page(10, "기본 1", false))], Some(0)),
            PageAction::Full
        );
    }

    #[test]
    fn 칸_수를_모르면_덮어쓰지_않고_먼저_만들어_본다() {
        let pages = [current(page(1, "내 페이지", true))];
        assert_eq!(decide(&pages, None), PageAction::Create);
    }

    #[test]
    fn 목록과_칸_수를_읽는다() {
        let pages = parse_pages(
            &serde_json::json!([{ "id": 3, "name": "a", "isEditable": true, "isDeletable": true, "current": true }]),
        );
        assert_eq!(pages, vec![current(page(3, "a", true))]);
        assert!(parse_pages(&Value::Null).is_empty());
        assert_eq!(
            parse_owned_page_count(&serde_json::json!({ "ownedPageCount": 5 })),
            Some(5)
        );
        assert_eq!(parse_owned_page_count(&Value::Null), None);
    }
}
