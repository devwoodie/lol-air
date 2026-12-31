//! 앱에서 여는 외부 페이지. 화면은 종류만 고르고 주소는 여기 고정한다(임의 주소를 열 수 없게).

use serde::Deserialize;

const SITE: &str = "https://lol-air.devwoodie.com";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LegalPage {
    Terms,
    Privacy,
}

impl LegalPage {
    pub fn url(self) -> String {
        match self {
            Self::Terms => format!("{SITE}/terms"),
            Self::Privacy => format!("{SITE}/privacy"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn 종류만_받고_주소는_고정() {
        assert_eq!(
            LegalPage::Terms.url(),
            "https://lol-air.devwoodie.com/terms"
        );
        assert_eq!(
            LegalPage::Privacy.url(),
            "https://lol-air.devwoodie.com/privacy"
        );
        let parsed: LegalPage = serde_json::from_str("\"privacy\"").unwrap();
        assert_eq!(parsed, LegalPage::Privacy);
        assert!(serde_json::from_str::<LegalPage>("\"https://evil.example\"").is_err());
    }
}
