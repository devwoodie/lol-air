const POSITION_LABELS: Readonly<Record<string, string>> = {
  top: "탑",
  jungle: "정글",
  middle: "미드",
  bottom: "원딜",
  utility: "서포터",
};

/** LCU 포지션 → 한글. 모르면 null (일반 게임 등) */
export function positionLabel(position: string | null): string | null {
  if (!position) return null;
  return POSITION_LABELS[position.toLowerCase()] ?? null;
}
