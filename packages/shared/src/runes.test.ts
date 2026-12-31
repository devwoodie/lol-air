import { describe, expect, it } from "vitest";
import { ChampSelectViewSchema, RunesAppliedEventSchema } from "./runes";

const rune = (id: number, name: string) => ({ id, name, iconUrl: null });

describe("챔피언 선택 스키마", () => {
  it("챔피언 선택 중이 아니면 빈 상태", () => {
    expect(
      ChampSelectViewSchema.parse({
        active: false,
        championId: null,
        championName: null,
        position: null,
        locked: false,
        recommendations: [],
        appliedIndex: null,
        error: null,
      }).active,
    ).toBe(false);
  });

  it("추천과 칸 가득 참 오류", () => {
    const view = ChampSelectViewSchema.parse({
      active: true,
      championId: 103,
      championName: "아리",
      position: "middle",
      locked: true,
      recommendations: [
        {
          index: 0,
          keystone: rune(8112, "감전"),
          primaryStyle: rune(8100, "지배"),
          subStyle: rune(8200, "마법"),
          perks: [rune(8112, "감전")],
          applicable: false,
        },
      ],
      appliedIndex: 0,
      error: { kind: "pagesFull", message: "룬 페이지 칸이 가득 찼어요." },
    });
    expect(view.recommendations[0]?.keystone.name).toBe("감전");
    expect(view.error?.kind).toBe("pagesFull");
  });

  it("적용 결과 이벤트", () => {
    expect(
      RunesAppliedEventSchema.parse({ pageName: "LOL.AIR 아리", ok: true, error: null }).ok,
    ).toBe(true);
  });
});
