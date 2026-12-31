// 가짜 롤 클라이언트용 작은 한국어 게임 데이터. 아이콘 경로는 CommunityDragon 에 실제로 있는 것.

const P = "/lol-game-data/assets/v1/perk-images";

export const CHAMPIONS = [
  { id: -1, name: "없음", alias: "None" },
  { id: 103, name: "아리", alias: "Ahri" },
  { id: 134, name: "신드라", alias: "Syndra" },
];

export const PERK_STYLES = [
  { id: 8100, name: "지배", iconPath: `${P}/Styles/7200_Domination.png` },
  { id: 8200, name: "마법", iconPath: `${P}/Styles/7202_Sorcery.png` },
  { id: 8300, name: "영감", iconPath: `${P}/Styles/7203_Whimsy.png` },
];

export const PERKS = [
  { id: 8112, name: "감전", iconPath: `${P}/Styles/Domination/Electrocute/Electrocute.png` },
  { id: 8126, name: "비열한 한 방", iconPath: `${P}/Styles/Domination/CheapShot/CheapShot.png` },
  {
    id: 8138,
    name: "사냥의 증표",
    iconPath: `${P}/Styles/Domination/EyeballCollection/EyeballCollection.png`,
  },
  {
    id: 8135,
    name: "보물 사냥꾼",
    iconPath: `${P}/Styles/Domination/TreasureHunter/TreasureHunter.png`,
  },
  { id: 8214, name: "콩콩이 소환", iconPath: `${P}/Styles/Sorcery/SummonAery/SummonAery.png` },
  {
    id: 8226,
    name: "마나순환 팔찌",
    iconPath: `${P}/Styles/Sorcery/ManaflowBand/ManaflowBand.png`,
  },
  { id: 8210, name: "깨달음", iconPath: `${P}/Styles/Sorcery/Transcendence/Transcendence.png` },
  { id: 8237, name: "주문 작열", iconPath: `${P}/Styles/Sorcery/Scorch/Scorch.png` },
  { id: 8369, name: "선제공격", iconPath: `${P}/Styles/Inspiration/FirstStrike/FirstStrike.png` },
  {
    id: 8304,
    name: "마법의 신발",
    iconPath: `${P}/Styles/Inspiration/MagicalFootwear/MagicalFootwear.png`,
  },
  {
    id: 8345,
    name: "비스킷 배달",
    iconPath: `${P}/Styles/Inspiration/BiscuitDelivery/BiscuitDelivery.png`,
  },
  {
    id: 8347,
    name: "우주적 통찰력",
    iconPath: `${P}/Styles/Inspiration/CosmicInsight/CosmicInsight.png`,
  },
  { id: 5008, name: "적응형 능력치", iconPath: `${P}/StatMods/StatModsAdaptiveForceIcon.png` },
  { id: 5001, name: "체력 증가", iconPath: `${P}/StatMods/StatModsHealthPlusIcon.png` },
];

const SHARDS = [5008, 5008, 5001];

/** 아리·신드라 미드용 추천 3개 (감전 / 콩콩이 / 선제공격) */
const RECOMMENDED = [
  { primary: 8100, sub: 8200, perks: [8112, 8126, 8138, 8135, 8226, 8210] },
  { primary: 8200, sub: 8300, perks: [8214, 8226, 8210, 8237, 8304, 8347] },
  { primary: 8300, sub: 8200, perks: [8369, 8304, 8345, 8347, 8226, 8210] },
];

const perkById = new Map(PERKS.map((perk) => [perk.id, perk]));

/**
 * GET /lol-perks/v1/recommended-pages/... 응답. 실제 응답 모양은 확인 필요라
 * perks 객체 배열 + primaryPerkStyleId / secondaryPerkStyleId 모양으로 준다.
 */
export function recommendedPages(championId, position) {
  return RECOMMENDED.map(({ primary, sub, perks }) => ({
    championId,
    position,
    isDefaultPosition: true,
    primaryPerkStyleId: primary,
    secondaryPerkStyleId: sub,
    keystone: perkById.get(perks[0]),
    perks: [...perks, ...SHARDS].map((id) => perkById.get(id) ?? { id, name: String(id) }),
  }));
}
