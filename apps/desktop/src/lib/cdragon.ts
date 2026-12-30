/**
 * CommunityDragon 공개 이미지 주소(키 필요 없음).
 * 경로는 CommunityDragon 구조를 따른 것으로 실제 응답 확인 필요. CSP 를 켤 때 raw.communitydragon.org 허용 필요.
 */
const BASE = "https://raw.communitydragon.org/latest/plugins";

export function profileIconUrl(iconId: number): string {
  return `${BASE}/rcp-be-lol-game-data/global/default/v1/profile-icons/${iconId}.jpg`;
}

export function rankedEmblemUrl(tier: string): string {
  return `${BASE}/rcp-fe-lol-static-assets/global/default/images/ranked-emblem/emblem-${tier.toLowerCase()}.png`;
}
