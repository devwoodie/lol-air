import { z } from "zod";

/**
 * 앱 설정. 주인은 데스크톱 앱 Rust 층(src-tauri/src/settings)이고,
 * 화면은 get_settings / update_settings 명령과 settings://changed 이벤트로 받는다.
 */

/** 자동 수락까지 기다리는 시간(초). 고정값이며 Rust 의 AUTO_ACCEPT_DELAY 와 같다. */
export const AUTO_ACCEPT_DELAY_SEC = 3;

export const FLASH_KEYS = ["keep", "D", "F"] as const;
export const FlashKeySchema = z.enum(FLASH_KEYS);
export type FlashKey = z.infer<typeof FlashKeySchema>;

/** 게임 잡힘 효과음. 소리는 데스크톱 앱 화면(lib/chime.ts)이 합성한다 */
export const MATCH_FOUND_SOUNDS = ["chime", "bell", "marimba", "alarm"] as const;
export const MatchFoundSoundSchema = z.enum(MATCH_FOUND_SOUNDS);
export type MatchFoundSound = z.infer<typeof MatchFoundSoundSchema>;

/** 모르는 필드(예전 delaySec 등)는 버리고 읽는다. */
export const SettingsSchema = z.object({
  autoAccept: z.object({
    enabled: z.boolean(),
  }),
  matchFoundNotify: z.object({
    enabled: z.boolean(),
  }),
  /** 게임이 잡혔을 때 나는 효과음 (게임 잡힘 알림이 켜져 있을 때만, 기본 차임) */
  matchFoundSound: MatchFoundSoundSchema.default("chime"),
  /** 챔피언을 확정하면 추천 1번의 룬(LOL.AIR 페이지)과 스펠을 적용 */
  runeAutoApply: z.object({
    enabled: z.boolean(),
  }),
  /** 점멸 위치: 그대로(끔) / D(spell1) / F(spell2). 챔피언 확정 때 점멸이 반대 칸이면 바꾼다 */
  flashKey: FlashKeySchema,
  /** 솔로·자유 랭크 게임이 끝나면 LP 변화를 데스크톱 알림으로 (기본 켜짐) */
  lpChangeNotify: z
    .object({
      enabled: z.boolean(),
    })
    .default({ enabled: true }),
});
export type Settings = z.infer<typeof SettingsSchema>;

/** 부분 갱신 (빠진 값은 그대로) */
export interface SettingsPatch {
  autoAccept?: Partial<Settings["autoAccept"]>;
  matchFoundNotify?: Partial<Settings["matchFoundNotify"]>;
  matchFoundSound?: MatchFoundSound;
  runeAutoApply?: Partial<Settings["runeAutoApply"]>;
  flashKey?: FlashKey;
  lpChangeNotify?: Partial<Settings["lpChangeNotify"]>;
}

export const DEFAULT_SETTINGS: Settings = {
  autoAccept: { enabled: false },
  matchFoundNotify: { enabled: true },
  matchFoundSound: "chime",
  runeAutoApply: { enabled: true },
  flashKey: "keep",
  lpChangeNotify: { enabled: true },
};

/**
 * matchmaking://search, get_queue_search. 찾는 중이면 시작 시각(유닉스 ms)과 예상 시간(초), 아니면 null.
 * LCU `/lol-matchmaking/v1/search` 필드는 확인 필요.
 */
export const QueueSearchSchema = z
  .object({
    startedAt: z.number(),
    estimatedSec: z.number().nullable(),
  })
  .nullable();
export type QueueSearch = z.infer<typeof QueueSearchSchema>;

/**
 * matchmaking://ready-check. state·playerResponse 는 LCU 값 그대로
 * (InProgress·EveryoneReady·Invalid… / None·Accepted·Declined, 확인 필요). 수락 창이 없어지면 "None".
 */
export const ReadyCheckEventSchema = z.object({
  state: z.string(),
  playerResponse: z.string(),
  /** 자동 수락 예정 시각(유닉스 ms) */
  autoAcceptAt: z.number().optional(),
});
export type ReadyCheckEvent = z.infer<typeof ReadyCheckEventSchema>;

/** 로그인 시 자동 실행. 주인은 OS 등록 상태. available 은 설치된(릴리스) 앱에서만 true */
export const AutostartStateSchema = z.object({
  enabled: z.boolean(),
  available: z.boolean(),
});
export type AutostartState = z.infer<typeof AutostartStateSchema>;
