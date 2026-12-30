// 가짜 전적에 쓰는 실제 챔피언·아이템·룬·스펠 id. fetch-game-data.mjs 가 이 id 들의 한국어 이름을 받아 둔다.

/** 포지션별 챔피언 (id) */
export const ROLE_CHAMPIONS = {
  top: [266, 86, 875, 24, 122],
  jungle: [64, 121, 104, 59],
  middle: [103, 134, 7, 61, 238, 157, 245],
  bottom: [222, 51, 145, 236, 81],
  utility: [412, 117, 89, 111, 99],
};

export const MATCH_CHAMPION_IDS = [...new Set(Object.values(ROLE_CHAMPIONS).flat())];

/** 포지션별 완성 아이템 후보 (패치로 없어진 id 는 데이터 만들 때 빠진다) */
export const ROLE_ITEMS = {
  top: [3071, 6333, 3053, 3047, 3111, 6610, 3748, 3074],
  jungle: [6692, 3142, 6694, 3814, 3158, 3071, 6333, 3111],
  middle: [6655, 3089, 3157, 3020, 3135, 4645, 3165, 3116],
  bottom: [3031, 3006, 3094, 3046, 3036, 3072, 6672, 3085],
  utility: [3190, 3109, 3050, 2065, 3107, 3222, 3504, 3158],
};

/** 장신구 (item6) */
export const TRINKETS = [3340, 3364, 3363];

export const MATCH_ITEM_IDS = [...new Set([...Object.values(ROLE_ITEMS).flat(), ...TRINKETS])];

/** 포지션별 스펠 (D, F) */
export const ROLE_SPELLS = {
  top: [
    [4, 12],
    [4, 14],
  ],
  jungle: [[4, 11]],
  middle: [
    [4, 14],
    [4, 12],
  ],
  bottom: [
    [4, 7],
    [4, 21],
  ],
  utility: [
    [4, 14],
    [4, 3],
  ],
};

/** 포지션별 [핵심 룬, 주 스타일] */
export const ROLE_KEYSTONES = {
  top: [
    [8010, 8000],
    [8437, 8400],
  ],
  jungle: [
    [8010, 8000],
    [8112, 8100],
    [8128, 8100],
  ],
  middle: [
    [8112, 8100],
    [8214, 8200],
    [8229, 8200],
  ],
  bottom: [
    [8008, 8000],
    [8021, 8000],
    [8369, 8300],
  ],
  utility: [
    [8439, 8400],
    [8214, 8200],
    [8465, 8400],
  ],
};

export const STYLE_IDS = [8000, 8100, 8200, 8300, 8400];
