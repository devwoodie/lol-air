import type { Recommendation, RuneInfo, RuneStyle } from "@lol-air/shared";
import { buildRuneTree } from "./runeTree";

const r = (id: number, name = String(id)): RuneInfo => ({ id, name, iconUrl: null });
const SHARDS = [
  { kind: "statMod" as const, perks: [r(5008), r(5005), r(5007)] },
  { kind: "statMod" as const, perks: [r(5008), r(5010), r(5001)] },
  { kind: "statMod" as const, perks: [r(5011), r(5013), r(5001)] },
];

const STYLES: RuneStyle[] = [
  {
    id: 8100,
    name: "지배",
    iconUrl: null,
    slots: [
      { kind: "keystone", perks: [r(8112, "감전"), r(8128), r(9923)] },
      { kind: "regular", perks: [r(8126), r(8139), r(8143)] },
      { kind: "regular", perks: [r(8137), r(8140), r(8141)] },
      { kind: "regular", perks: [r(8135), r(8105), r(8106)] },
      ...SHARDS,
    ],
  },
  {
    id: 8200,
    name: "마법",
    iconUrl: null,
    slots: [
      { kind: "keystone", perks: [r(8214), r(8229), r(8230), r(8992)] },
      { kind: "regular", perks: [r(8224), r(8226), r(8275)] },
      { kind: "regular", perks: [r(8210), r(8234), r(8233)] },
      { kind: "regular", perks: [r(8237), r(8232), r(8236)] },
      ...SHARDS,
    ],
  },
];

function page(perkIds: number[], primary = 8100, sub = 8200): Recommendation {
  return {
    index: 0,
    keystone: r(perkIds[0] ?? 0),
    primaryStyle: r(primary),
    subStyle: r(sub),
    perks: perkIds.map((id) => r(id)),
    applicable: perkIds.length === 9,
  };
}

const ELECTROCUTE = [8112, 8126, 8137, 8135, 8226, 8210, 5008, 5010, 5001];

function selectedIds(rows: { cells: { rune: RuneInfo; selected: boolean }[] }[]) {
  return rows.map((row) => row.cells.filter((cell) => cell.selected).map((cell) => cell.rune.id));
}

describe("buildRuneTree", () => {
  it("주 룬: 핵심 줄 + 일반 3줄에서 고른 것", () => {
    const tree = buildRuneTree(STYLES, page(ELECTROCUTE));
    expect(tree?.primary.style.name).toBe("지배");
    expect(tree?.primary.rows.map((row) => row.kind)).toEqual([
      "keystone",
      "regular",
      "regular",
      "regular",
    ]);
    expect(selectedIds(tree?.primary.rows ?? [])).toEqual([[8112], [8126], [8137], [8135]]);
  });

  it("보조 룬: 보조 스타일 일반 3줄 중 고른 2개", () => {
    const tree = buildRuneTree(STYLES, page(ELECTROCUTE));
    expect(tree?.secondary.style.name).toBe("마법");
    expect(tree?.secondary.rows).toHaveLength(3);
    expect(selectedIds(tree?.secondary.rows ?? [])).toEqual([[8226], [8210], []]);
  });

  it("파편: 마지막 3개를 줄 순서대로 (같은 id 가 여러 줄에 있어도)", () => {
    const tree = buildRuneTree(STYLES, page(ELECTROCUTE));
    expect(selectedIds(tree?.shards ?? [])).toEqual([[5008], [5010], [5001]]);
    // 5008 을 두 줄에서 고른 경우 각 줄에서만 선택
    const both = buildRuneTree(STYLES, page([...ELECTROCUTE.slice(0, 6), 5008, 5008, 5011]));
    expect(selectedIds(both?.shards ?? [])).toEqual([[5008], [5008], [5011]]);
  });

  it("스타일 정보가 없으면 null", () => {
    expect(buildRuneTree([], page(ELECTROCUTE))).toBeNull();
    expect(buildRuneTree(STYLES, page(ELECTROCUTE, 8100, 9999))).toBeNull();
  });
});
