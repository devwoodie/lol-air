import { formatTier, tierName, winRate } from "./rank";

describe("tierName", () => {
  it("티어를 한글로", () => {
    expect(tierName("IRON")).toBe("아이언");
    expect(tierName("EMERALD")).toBe("에메랄드");
    expect(tierName("GRANDMASTER")).toBe("그랜드마스터");
  });

  it("모르는 티어는 그대로", () => {
    expect(tierName("NEWTIER")).toBe("NEWTIER");
  });
});

describe("formatTier", () => {
  it("티어 + 단계(숫자)", () => {
    expect(formatTier("GOLD", "II")).toBe("골드 2");
    expect(formatTier("DIAMOND", "IV")).toBe("다이아몬드 4");
    expect(formatTier("SILVER", "I")).toBe("실버 1");
  });

  it("마스터 이상은 단계 없이", () => {
    expect(formatTier("MASTER", "I")).toBe("마스터");
    expect(formatTier("GRANDMASTER", "I")).toBe("그랜드마스터");
    expect(formatTier("CHALLENGER", "I")).toBe("챌린저");
  });

  it("티어가 없으면 Unranked", () => {
    expect(formatTier(null, null)).toBe("Unranked");
  });

  it("단계가 없으면 티어만", () => {
    expect(formatTier("GOLD", null)).toBe("골드");
  });
});

describe("winRate", () => {
  it("반올림한 승률", () => {
    expect(winRate(12, 10)).toBe(55);
    expect(winRate(1, 2)).toBe(33);
  });

  it("판수가 없으면 null", () => {
    expect(winRate(0, 0)).toBeNull();
  });
});
