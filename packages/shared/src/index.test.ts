import { describe, expect, it } from "vitest";
import { PLATFORMS, PlatformSchema, checkRiotId, parseRiotId, regionOf } from "./index";

describe("regionOf", () => {
  it("한국 서버는 asia 지역이다", () => {
    expect(regionOf("kr")).toBe("asia");
  });

  it("모든 플랫폼에 지역이 있다", () => {
    for (const platform of PLATFORMS) {
      expect(regionOf(platform)).toBeTruthy();
    }
  });

  it("모르는 플랫폼은 스키마에서 거절한다", () => {
    expect(PlatformSchema.safeParse("xx1").success).toBe(false);
  });
});

describe("parseRiotId", () => {
  it("이름#태그를 나눈다", () => {
    expect(parseRiotId("Hide on bush#KR1")).toEqual({ gameName: "Hide on bush", tagLine: "KR1" });
  });

  it("태그가 없으면 null", () => {
    expect(parseRiotId("Hide on bush")).toBeNull();
  });

  it("글자 종류·짧은 태그는 막지 않는다 (있는지는 Riot 이 판단)", () => {
    expect(parseRiotId("ㄴㅇㄹ#ㅇㄹ")).toEqual({ gameName: "ㄴㅇㄹ", tagLine: "ㅇㄹ" });
    expect(parseRiotId("이름#K")).toEqual({ gameName: "이름", tagLine: "K" });
    expect(parseRiotId("  a #  KR1 ")).toEqual({ gameName: "a", tagLine: "KR1" });
  });
});

describe("checkRiotId", () => {
  it.each([
    ["Hide on bush", "noHash"],
    ["a#b#c", "noHash"],
    ["#KR1", "emptyName"],
    ["이름#", "emptyTag"],
    ["이름#   ", "emptyTag"],
    ["가".repeat(17) + "#KR1", "tooLong"],
    ["이름#ABCDEF", "tooLong"],
  ])("%s → %s", (input, reason) => {
    expect(checkRiotId(input)).toEqual({ ok: false, reason });
  });

  it("최대 길이까지는 허용", () => {
    expect(checkRiotId("가".repeat(16) + "#ABCDE")).toEqual({
      ok: true,
      riotId: { gameName: "가".repeat(16), tagLine: "ABCDE" },
    });
  });
});
