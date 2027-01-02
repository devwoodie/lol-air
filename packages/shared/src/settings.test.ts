import { describe, expect, it } from "vitest";
import {
  AUTO_ACCEPT_DELAY_SEC,
  DEFAULT_SETTINGS,
  MATCH_FOUND_SOUNDS,
  QueueSearchSchema,
  ReadyCheckEventSchema,
  SettingsSchema,
} from "./settings";

describe("설정 스키마", () => {
  it("기본값: 자동 수락 꺼짐, 게임 잡힘 알림 켜짐", () => {
    expect(SettingsSchema.parse(DEFAULT_SETTINGS)).toEqual({
      autoAccept: { enabled: false },
      matchFoundNotify: { enabled: true },
      matchFoundSound: "chime",
      runeAutoApply: { enabled: true },
      flashKey: "keep",
      lpChangeNotify: { enabled: true },
    });
  });

  it("LP 변화 알림: 없으면 켜짐(예전 값 호환), 끈 값은 그대로", () => {
    const { lpChangeNotify: _omit, ...old } = DEFAULT_SETTINGS;
    expect(SettingsSchema.parse(old).lpChangeNotify).toEqual({ enabled: true });
    expect(
      SettingsSchema.parse({ ...DEFAULT_SETTINGS, lpChangeNotify: { enabled: false } })
        .lpChangeNotify,
    ).toEqual({ enabled: false });
  });

  it("매칭 대기: 찾는 중이면 시작 시각·예상, 아니면 null", () => {
    expect(QueueSearchSchema.parse({ startedAt: 1, estimatedSec: null })).toEqual({
      startedAt: 1,
      estimatedSec: null,
    });
    expect(QueueSearchSchema.parse(null)).toBeNull();
    expect(QueueSearchSchema.safeParse({ startedAt: "x" }).success).toBe(false);
  });

  it("효과음: 없으면 차임(예전 값 호환), 모르는 소리는 거부", () => {
    const { matchFoundSound: _omit, ...old } = DEFAULT_SETTINGS;
    expect(SettingsSchema.parse(old).matchFoundSound).toBe("chime");
    for (const matchFoundSound of MATCH_FOUND_SOUNDS) {
      expect(SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, matchFoundSound }).success).toBe(true);
    }
    expect(SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, matchFoundSound: "x" }).success).toBe(
      false,
    );
  });

  it("점멸 위치는 keep·D·F 만", () => {
    expect(SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, flashKey: "D" }).success).toBe(true);
    expect(SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, flashKey: "G" }).success).toBe(false);
  });

  it("자동 수락은 3초 고정", () => {
    expect(AUTO_ACCEPT_DELAY_SEC).toBe(3);
  });

  it("예전 delaySec·spellAutoApply 가 와도 버리고 읽는다", () => {
    expect(
      SettingsSchema.parse({
        autoAccept: { enabled: true, delaySec: 2 },
        matchFoundNotify: { enabled: false },
        runeAutoApply: { enabled: false },
        spellAutoApply: { enabled: true },
        flashKey: "F",
      }),
    ).toEqual({
      autoAccept: { enabled: true },
      matchFoundNotify: { enabled: false },
      matchFoundSound: "chime",
      runeAutoApply: { enabled: false },
      flashKey: "F",
      lpChangeNotify: { enabled: true },
    });
  });

  it("수락 창 이벤트: 자동 수락 예정 시각은 있을 수도 없을 수도", () => {
    expect(
      ReadyCheckEventSchema.parse({ state: "InProgress", playerResponse: "None", autoAcceptAt: 1 }),
    ).toEqual({ state: "InProgress", playerResponse: "None", autoAcceptAt: 1 });
    expect(
      ReadyCheckEventSchema.parse({ state: "InProgress", playerResponse: "Accepted" }).autoAcceptAt,
    ).toBeUndefined();
  });
});
