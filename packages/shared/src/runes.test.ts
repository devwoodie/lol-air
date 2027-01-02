import { describe, expect, it } from "vitest";
import {
  ChampSelectViewSchema,
  ChampionRecordSchema,
  ChampionDetailsSchema,
  ItemBuildSchema,
  RuneStyleSchema,
  RunesAppliedEventSchema,
} from "./runes";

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
        spells: null,
      }).active,
    ).toBe(false);
  });

  it("맵: 칼바람은 그대로, 없거나 모르는 값은 협곡", () => {
    const base = {
      active: true,
      championId: 103,
      championName: "아리",
      position: null,
      locked: true,
      recommendations: [],
      appliedIndex: null,
      error: null,
      spells: null,
    };
    expect(ChampSelectViewSchema.parse({ ...base, map: "howlingAbyss" }).map).toBe("howlingAbyss");
    expect(ChampSelectViewSchema.parse({ ...base, map: "mayhem" }).map).toBe("mayhem");
    expect(ChampSelectViewSchema.parse(base).map).toBe("summonersRift");
    expect(ChampSelectViewSchema.parse({ ...base, map: "tft" }).map).toBe("summonersRift");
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
      spells: { d: rune(14, "점화"), f: rune(4, "점멸") },
    });
    expect(view.spells?.f.name).toBe("점멸");
    expect(view.recommendations[0]?.keystone.name).toBe("감전");
    expect(view.error?.kind).toBe("pagesFull");
  });

  it("적용 결과 이벤트", () => {
    expect(
      RunesAppliedEventSchema.parse({ pageName: "LOL.AIR 아리", ok: true, error: null }).ok,
    ).toBe(true);
  });

  it("룬 구조: 스타일별 핵심·일반·파편 줄", () => {
    const style = RuneStyleSchema.parse({
      id: 8400,
      name: "결의",
      iconUrl: null,
      slots: [
        { kind: "keystone", perks: [rune(8437, "착취의 손아귀")] },
        { kind: "statMod", perks: [rune(5008, "적응형 능력치")] },
      ],
    });
    expect(style.slots.map((slot) => slot.kind)).toEqual(["keystone", "statMod"]);
    expect(RuneStyleSchema.safeParse({ ...style, slots: [{ kind: "x", perks: [] }] }).success).toBe(
      false,
    );
  });

  it("챔피언 정보와 추천 아이템", () => {
    expect(
      ChampionDetailsSchema.parse({
        id: 103,
        name: "아리",
        title: "구미호",
        alias: "Ahri",
        iconUrl: null,
        skills: [{ key: "Q", name: "현혹의 구슬", description: "한 줄\n둘째 줄", iconUrl: null }],
      }).skills[0]?.key,
    ).toBe("Q");
    const build = ItemBuildSchema.parse({
      starting: [
        [
          { item: rune(1056, "도란의 반지"), count: 1 },
          { item: rune(2003, "체력 물약"), count: 2 },
        ],
      ],
      stages: [[rune(6655, "루덴의 메아리")]],
    });
    expect(build.starting[0]?.[1]?.count).toBe(2);
    expect(
      ItemBuildSchema.safeParse({ starting: [[{ item: rune(1, "x"), count: 0 }]], stages: [] })
        .success,
    ).toBe(false);
  });
});

describe("내 챔피언 기록 스키마", () => {
  it("판수·승패·KDA(없으면 null)", () => {
    expect(ChampionRecordSchema.parse({ games: 5, wins: 3, losses: 2, kda: "3.2" }).kda).toBe(
      "3.2",
    );
    expect(ChampionRecordSchema.parse({ games: 0, wins: 0, losses: 0, kda: null }).kda).toBeNull();
    expect(
      ChampionRecordSchema.safeParse({ games: -1, wins: 0, losses: 0, kda: null }).success,
    ).toBe(false);
  });
});
