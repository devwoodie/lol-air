/**
 * CommunityDragon 공개 이미지 주소(키 필요 없음). 아래 경로는 모두 실제 주소 200 확인.
 * CSP 를 켤 때 raw.communitydragon.org 허용 필요.
 */
const BASE = "https://raw.communitydragon.org/latest/plugins";

export function profileIconUrl(iconId: number): string {
  return `${BASE}/rcp-be-lol-game-data/global/default/v1/profile-icons/${iconId}.jpg`;
}

/**
 * 티어 엠블럼. 여백 없이 꽉 찬 500x500 이미지(iron~challenger).
 * 티어가 없으면(언랭크) unranked.png.
 */
export function rankedEmblemUrl(tier: string | null): string {
  const name = tier ? tier.toLowerCase() : "unranked";
  return `${BASE}/rcp-fe-lol-shared-components/global/default/${name}.png`;
}

/** 챔피언 얼굴(정사각 아이콘, 실제 주소 200 확인) */
export function championIconUrl(championId: number): string {
  return `${BASE}/rcp-be-lol-game-data/global/default/v1/champion-icons/${championId}.png`;
}
