//! 챔피언 정보(이름·칭호·얼굴·스킬). `/lol-game-data/assets/v1/champions/{id}.json` 은 실제 클라이언트로 확인 필요.

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::runes::assets::icon_url;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Skill {
    /// P · Q · W · E · R
    pub key: String,
    pub name: String,
    /// 태그를 걷어 낸 텍스트 (줄바꿈은 \n). 화면에서 HTML 로 넣지 않는다
    pub description: String,
    pub icon_url: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ChampionDetails {
    pub id: i64,
    pub name: String,
    pub title: String,
    /// 영문 이름 (게임 파일 경로에 쓴다, 예: Ahri)
    pub alias: String,
    pub icon_url: Option<String>,
    pub skills: Vec<Skill>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawAbility {
    spell_key: Option<String>,
    name: Option<String>,
    description: Option<String>,
    ability_icon_path: Option<String>,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", default)]
struct RawChampion {
    id: Option<i64>,
    name: Option<String>,
    title: Option<String>,
    alias: Option<String>,
    square_portrait_path: Option<String>,
    passive: Option<RawAbility>,
    spells: Vec<RawAbility>,
}

/// 스킬 설명의 게임 태그(<br>, <magicDamage> 등)를 걷어 내고 읽을 수 있는 텍스트로.
/// <br> 은 줄바꿈, 나머지 태그는 지우고 글자만 남긴다. 몇 가지 HTML 엔티티도 푼다.
pub fn clean_description(raw: &str) -> String {
    let with_breaks = raw
        .replace("<br />", "\n")
        .replace("<br/>", "\n")
        .replace("<br>", "\n");
    // 나머지 태그는 지운다 (글자만 남김)
    let mut text = String::with_capacity(with_breaks.len());
    let mut in_tag = false;
    for ch in with_breaks.chars() {
        match ch {
            '<' => in_tag = true,
            '>' if in_tag => in_tag = false,
            _ if !in_tag => text.push(ch),
            _ => {}
        }
    }
    // 엔티티는 태그를 지운 뒤에 푼다 (&lt; 가 태그로 지워지지 않게)
    let decoded = text
        .replace("&nbsp;", " ")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&amp;", "&");
    decoded
        .lines()
        .map(|line| line.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|line| !line.is_empty())
        .collect::<Vec<_>>()
        .join("\n")
}

fn to_skill(key: &str, raw: RawAbility) -> Skill {
    Skill {
        key: key.to_uppercase(),
        name: raw.name.unwrap_or_default(),
        description: clean_description(raw.description.as_deref().unwrap_or_default()),
        icon_url: raw.ability_icon_path.as_deref().and_then(icon_url),
    }
}

pub fn parse_champion(value: &Value) -> Option<ChampionDetails> {
    let raw: RawChampion = serde_json::from_value(value.clone()).ok()?;
    let id = raw.id?;
    let name = raw.name.filter(|name| !name.is_empty())?;
    let passive = raw.passive.map(|passive| to_skill("P", passive));
    let spells = raw.spells.into_iter().map(|spell| {
        let key = spell.spell_key.clone().unwrap_or_default();
        to_skill(&key, spell)
    });
    Some(ChampionDetails {
        id,
        name,
        title: raw.title.unwrap_or_default(),
        alias: raw.alias.unwrap_or_default(),
        icon_url: raw.square_portrait_path.as_deref().and_then(icon_url),
        skills: passive.into_iter().chain(spells).collect(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const AHRI: &str = include_str!("fixtures/ahri_champion.json");

    #[test]
    fn 태그를_걷어_낸다() {
        assert_eq!(
            clean_description(
                "구슬이 <magicDamage>마법 피해</magicDamage>를 줍니다.<br>돌아올 때 <trueDamage>고정 피해</trueDamage>"
            ),
            "구슬이 마법 피해를 줍니다.\n돌아올 때 고정 피해"
        );
        assert_eq!(clean_description("a<br><br>b"), "a\nb");
        assert_eq!(
            clean_description("A &amp; B&nbsp;C &lt;x&gt;"),
            "A & B C <x>"
        );
        assert_eq!(clean_description("  공백   여러   개  "), "공백 여러 개");
        assert_eq!(
            clean_description("<script>alert(1)</script>끝"),
            "alert(1)끝"
        );
    }

    #[test]
    fn 아리_정보와_스킬_5개() {
        let value: Value = serde_json::from_str(AHRI).unwrap();
        let ahri = parse_champion(&value).unwrap();
        assert_eq!(ahri.id, 103);
        assert_eq!(ahri.name, "아리");
        assert_eq!(ahri.title, "구미호");
        assert_eq!(ahri.alias, "Ahri");
        assert!(
            ahri.icon_url
                .as_deref()
                .unwrap()
                .ends_with("/v1/champion-icons/103.png")
        );
        let keys: Vec<&str> = ahri.skills.iter().map(|s| s.key.as_str()).collect();
        assert_eq!(keys, ["P", "Q", "W", "E", "R"]);
        assert_eq!(ahri.skills[0].name, "정기 흡수");
        assert!(ahri.skills[0].description.contains('\n'));
        assert!(!ahri.skills.iter().any(|s| s.description.contains('<')));
        assert!(
            ahri.skills[1]
                .icon_url
                .as_deref()
                .unwrap()
                .ends_with("icons_ahri_q.png")
        );
    }

    #[test]
    fn 모양이_틀리면_none() {
        assert!(parse_champion(&Value::Null).is_none());
        assert!(parse_champion(&serde_json::json!({ "name": "id 없음" })).is_none());
    }
}
