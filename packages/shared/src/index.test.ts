import { describe, expect, it } from "vitest";
import { PLATFORMS, PlatformSchema, parseRiotId, regionOf } from "./index";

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

  it("태그가 너무 짧으면 null", () => {
    expect(parseRiotId("이름#K")).toBeNull();
  });
});
