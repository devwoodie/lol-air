// 가짜 롤 클라이언트용 한국어 게임 데이터. 아이콘 경로는 CommunityDragon 에 실제로 있는 것.
import { readFileSync } from "node:fs";

/**
 * 룬·룬 스타일: CommunityDragon 한국어 데이터에서 뽑은 data/*.json (fetch-game-data.mjs 로 만든다).
 * 스타일에는 slots(kKeyStone / kMixedRegularSplashable / kStatMod)가 있어 룬 구조를 그릴 수 있다.
 */
const readJson = (name) =>
  JSON.parse(readFileSync(new URL(`./data/${name}`, import.meta.url), "utf8"));
const PERK_STYLES_FILE = readJson("perkstyles.json");

/** GET /lol-game-data/assets/v1/champion-summary.json (챔피언 선택·가짜 전적에 나오는 챔피언만) */
export const CHAMPIONS = readJson("champion-summary.json");
export const PERKS = readJson("perks.json");

/** GET /lol-game-data/assets/v1/perkstyles.json */
export function perkStylesBody() {
  return PERK_STYLES_FILE;
}

const SHARDS = [5008, 5008, 5001];

/** 아리·신드라 미드용 추천 3개 (감전·순간이동 / 콩콩이·점화 / 선제공격·유체화). 줄마다 하나씩 고른 실제 조합 */
const RECOMMENDED = [
  { primary: 8100, sub: 8200, perks: [8112, 8126, 8137, 8135, 8226, 8210], spells: [4, 12] },
  { primary: 8200, sub: 8300, perks: [8214, 8226, 8210, 8237, 8304, 8347], spells: [4, 14] },
  { primary: 8300, sub: 8200, perks: [8369, 8304, 8345, 8347, 8226, 8210], spells: [4, 6] },
];

const perkById = new Map(PERKS.map((perk) => [perk.id, perk]));

const HOWLING_ABYSS = 12;

/**
 * GET /lol-perks/v1/recommended-pages/... 응답. 실제 응답 모양은 확인 필요라
 * perks 객체 배열 + primaryPerkStyleId / secondaryPerkStyleId 모양으로 준다.
 * 칼바람(맵 12)은 다른 추천이 오는 걸 보이려고 순서를 바꿔 준다(마법 → 영감 → 지배).
 */
export function recommendedPages(championId, position, mapId = 11) {
  const pages = mapId === HOWLING_ABYSS ? [...RECOMMENDED.slice(1), RECOMMENDED[0]] : RECOMMENDED;
  return pages.map(({ primary, sub, perks, spells }) => ({
    championId,
    position,
    isDefaultPosition: true,
    primaryPerkStyleId: primary,
    secondaryPerkStyleId: sub,
    keystone: perkById.get(perks[0]),
    perks: [...perks, ...SHARDS].map((id) => perkById.get(id) ?? { id, name: String(id) }),
    summonerSpellIds: spells,
  }));
}

const SPELL_ICONS = "/lol-game-data/assets/DATA/Spells/Icons2D";

/** summoner-spells.json (작은 한국어 데이터, 아이콘 경로는 실제 CommunityDragon 것) */
export const SUMMONER_SPELLS = [
  { id: 4, name: "점멸", iconPath: `${SPELL_ICONS}/Summoner_flash.png` },
  { id: 14, name: "점화", iconPath: `${SPELL_ICONS}/SummonerIgnite.png` },
  { id: 12, name: "순간이동", iconPath: `${SPELL_ICONS}/Summoner_Teleport_New.png` },
  { id: 11, name: "강타", iconPath: `${SPELL_ICONS}/Summoner_smite.png` },
  { id: 7, name: "회복", iconPath: `${SPELL_ICONS}/Summoner_heal.png` },
  { id: 3, name: "탈진", iconPath: `${SPELL_ICONS}/Summoner_exhaust.png` },
  { id: 1, name: "정화", iconPath: `${SPELL_ICONS}/Summoner_boost.png` },
  { id: 21, name: "방어막", iconPath: `${SPELL_ICONS}/SummonerBarrier.png` },
  { id: 6, name: "유체화", iconPath: `${SPELL_ICONS}/Summoner_haste.png` },
];

export function spellName(id) {
  return SUMMONER_SPELLS.find((spell) => spell.id === id)?.name ?? String(id);
}

/** GET /lol-game-data/assets/v1/items.json (아리·신드라 추천 아이템에 나오는 것만) */
export const ITEMS = readJson("items.json");

/** GET /lol-game-data/assets/v1/champions/{id}.json (아리·신드라만, 없으면 null) */
export function championDetails(championId) {
  try {
    return readJson(`champions/${championId}.json`);
  } catch {
    return null;
  }
}
