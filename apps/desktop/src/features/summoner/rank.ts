const TIER_NAMES: Readonly<Record<string, string>> = {
  IRON: "아이언",
  BRONZE: "브론즈",
  SILVER: "실버",
  GOLD: "골드",
  PLATINUM: "플래티넘",
  EMERALD: "에메랄드",
  DIAMOND: "다이아몬드",
  MASTER: "마스터",
  GRANDMASTER: "그랜드마스터",
  CHALLENGER: "챌린저",
};

/** 마스터 이상은 단계가 없다 */
const APEX_TIERS = new Set(["MASTER", "GRANDMASTER", "CHALLENGER"]);

const DIVISION_NUMBERS: Readonly<Record<string, string>> = {
  I: "1",
  II: "2",
  III: "3",
  IV: "4",
};

export const UNRANKED_LABEL = "Unranked";

export function tierName(tier: string): string {
  return TIER_NAMES[tier] ?? tier;
}

/** "골드 2", "마스터", 티어가 없으면 "Unranked" */
export function formatTier(tier: string | null, division: string | null): string {
  if (!tier) return UNRANKED_LABEL;
  const name = tierName(tier);
  if (APEX_TIERS.has(tier) || !division) return name;
  return `${name} ${DIVISION_NUMBERS[division] ?? division}`;
}

/** 반올림한 승률(%). 판수가 없으면 null */
export function winRate(wins: number, losses: number): number | null {
  const games = wins + losses;
  return games > 0 ? Math.round((wins / games) * 100) : null;
}
