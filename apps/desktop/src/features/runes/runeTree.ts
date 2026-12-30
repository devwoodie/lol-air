import type { Recommendation, RuneInfo, RuneStyle, SlotKind } from "@lol-air/shared";

export interface RuneCell {
  rune: RuneInfo;
  selected: boolean;
}

export interface RuneRow {
  kind: SlotKind;
  cells: RuneCell[];
}

export interface RuneColumn {
  style: RuneStyle;
  rows: RuneRow[];
}

export interface RuneTree {
  /** 주 룬: 핵심 줄 + 일반 3줄 */
  primary: RuneColumn;
  /** 보조 룬: 보조 스타일 일반 3줄 (2개 선택) */
  secondary: RuneColumn;
  /** 파편 3줄 (줄마다 1개 선택) */
  shards: RuneRow[];
}

/** 페이지 9개 = 핵심 1 + 주 3 + 보조 2 + 파편 3 */
const PRIMARY_END = 4;
const SECONDARY_END = 6;

function rowsOf(style: RuneStyle, kinds: SlotKind[], isSelected: (id: number) => boolean) {
  return style.slots
    .filter((slot) => kinds.includes(slot.kind))
    .map((slot) => ({
      kind: slot.kind,
      cells: slot.perks.map((rune) => ({ rune, selected: isSelected(rune.id) })),
    }));
}

/**
 * 고른 페이지를 게임처럼 3열 구조로. 스타일 정보가 없으면 null.
 * 파편은 같은 id 가 여러 줄에 있어서, 페이지 마지막 3개를 파편 1·2·3줄 순서로 맞춘다.
 */
export function buildRuneTree(styles: RuneStyle[], page: Recommendation): RuneTree | null {
  const primaryStyle = styles.find((style) => style.id === page.primaryStyle.id);
  const subStyle = styles.find((style) => style.id === page.subStyle.id);
  if (!primaryStyle || !subStyle) return null;

  const ids = page.perks.map((perk) => perk.id);
  const keystone = ids[0];
  const primaryPicks = new Set(ids.slice(1, PRIMARY_END));
  const secondaryPicks = new Set(ids.slice(PRIMARY_END, SECONDARY_END));
  const shardPicks = ids.slice(SECONDARY_END);

  const keystoneRows = rowsOf(primaryStyle, ["keystone"], (id) => id === keystone);
  const primaryRows = rowsOf(primaryStyle, ["regular"], (id) => primaryPicks.has(id));
  const secondaryRows = rowsOf(subStyle, ["regular"], (id) => secondaryPicks.has(id));
  const shards = primaryStyle.slots
    .filter((slot) => slot.kind === "statMod")
    .map((slot, row) => ({
      kind: slot.kind,
      cells: slot.perks.map((rune) => ({ rune, selected: rune.id === shardPicks[row] })),
    }));

  return {
    primary: { style: primaryStyle, rows: [...keystoneRows, ...primaryRows] },
    secondary: { style: subStyle, rows: secondaryRows },
    shards,
  };
}
