//! 점멸 위치 맞추기 (D = spell1, F = spell2). 챔피언을 확정했을 때 점멸이 반대 칸이면 두 칸을 바꾼다.
//! `PATCH /lol-champ-select/v1/session/my-selection` 은 실제 클라이언트로 확인 필요.

use reqwest::Method;
use serde::{Deserialize, Serialize};
use serde_json::json;

use crate::lcu::client::LcuClient;
use crate::lcu::error::LcuError;

pub const FLASH_SPELL_ID: i64 = 4;
pub const MY_SELECTION_PATH: &str = "/lol-champ-select/v1/session/my-selection";

/// 점멸 위치 설정. 그대로(keep)면 아무것도 하지 않는다.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum FlashKey {
    #[default]
    #[serde(rename = "keep")]
    Keep,
    D,
    F,
}

/// (D, F)
pub type SpellPair = (i64, i64);

/// 점멸이 반대 칸에 있으면 두 칸을 바꾼 값. 점멸이 없거나 이미 맞거나 keep 이면 그대로.
pub fn place_flash(flash_key: FlashKey, spells: SpellPair) -> SpellPair {
    let (d, f) = spells;
    match flash_key {
        FlashKey::D if f == FLASH_SPELL_ID && d != FLASH_SPELL_ID => (f, d),
        FlashKey::F if d == FLASH_SPELL_ID && f != FLASH_SPELL_ID => (f, d),
        _ => spells,
    }
}

/// 보낼 스펠. 바뀔 게 없으면 None.
pub fn plan_flash(current: SpellPair, flash_key: FlashKey) -> Option<SpellPair> {
    let planned = place_flash(flash_key, current);
    (planned != current).then_some(planned)
}

/// 내 스펠 두 칸을 바꾼다
pub async fn set_my_spells(client: &LcuClient, spells: SpellPair) -> Result<(), LcuError> {
    let (spell1_id, spell2_id) = spells;
    client
        .send_json(
            Method::PATCH,
            MY_SELECTION_PATH,
            &json!({ "spell1Id": spell1_id, "spell2Id": spell2_id }),
        )
        .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::lcu::credentials::Credentials;
    use wiremock::matchers::{body_json, method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    const IGNITE: i64 = 14;
    const TELEPORT: i64 = 12;

    #[test]
    fn 점멸_위치_맞추기() {
        assert_eq!(
            place_flash(FlashKey::D, (IGNITE, FLASH_SPELL_ID)),
            (FLASH_SPELL_ID, IGNITE)
        );
        assert_eq!(
            place_flash(FlashKey::F, (FLASH_SPELL_ID, IGNITE)),
            (IGNITE, FLASH_SPELL_ID)
        );
    }

    #[test]
    fn 이미_맞거나_keep_이면_보내지_않는다() {
        assert_eq!(plan_flash((FLASH_SPELL_ID, IGNITE), FlashKey::D), None);
        assert_eq!(plan_flash((IGNITE, FLASH_SPELL_ID), FlashKey::F), None);
        assert_eq!(plan_flash((IGNITE, FLASH_SPELL_ID), FlashKey::Keep), None);
        assert_eq!(
            plan_flash((IGNITE, FLASH_SPELL_ID), FlashKey::D),
            Some((FLASH_SPELL_ID, IGNITE))
        );
    }

    #[test]
    fn 점멸이_없으면_아무것도_안_한다() {
        assert_eq!(plan_flash((IGNITE, TELEPORT), FlashKey::D), None);
        assert_eq!(plan_flash((IGNITE, TELEPORT), FlashKey::F), None);
    }

    #[test]
    fn 설정값은_keep_d_f() {
        assert_eq!(serde_json::to_value(FlashKey::Keep).unwrap(), json!("keep"));
        assert_eq!(serde_json::to_value(FlashKey::D).unwrap(), json!("D"));
        assert_eq!(FlashKey::default(), FlashKey::Keep);
    }

    #[tokio::test]
    async fn 스펠을_patch_로_바꾼다() {
        let server = MockServer::start().await;
        Mock::given(method("PATCH"))
            .and(path(MY_SELECTION_PATH))
            .and(body_json(json!({ "spell1Id": 4, "spell2Id": 14 })))
            .respond_with(ResponseTemplate::new(204))
            .expect(1)
            .mount(&server)
            .await;
        let credentials = Credentials {
            port: 0,
            token: "t".into(),
        };
        let client = LcuClient::with_base_url(&server.uri(), &credentials).unwrap();
        set_my_spells(&client, (4, 14)).await.unwrap();
    }

    /// `pnpm mock:lcu` 에서 [c] 로 챔피언 선택을 연 채 `cargo test -- --ignored` 로 실행
    #[tokio::test]
    #[ignore = "pnpm mock:lcu 가 켜져 있고 챔피언 선택 중이어야 한다"]
    async fn mock_lcu_에서_스펠을_바꾼다() {
        let path = std::env::temp_dir().join("lol-air-mock").join("lockfile");
        let content = std::fs::read_to_string(path).expect("mock lockfile");
        let credentials = crate::lcu::credentials::parse_lockfile(&content).unwrap();
        let client = LcuClient::connect(&credentials).unwrap();
        set_my_spells(&client, (4, 14)).await.unwrap();
    }
}
