import type { Recommendation, RuneInfo, SpellsView } from "@lol-air/shared";
import { RuneIcon } from "../../components/RuneIcon";
import { buildRuneTree, type RuneCell, type RuneRow } from "./runeTree";
import { useRuneStyles } from "./useChampSelect";

const ICON_SIZE: Record<RuneRow["kind"], string> = {
  keystone: "size-[38px]",
  regular: "size-7",
  statMod: "size-[22px]",
};

function Cell({ cell, size }: { cell: RuneCell; size: string }) {
  const { rune, selected } = cell;
  const look = selected
    ? "shadow-[0_0_0_2px_var(--color-air-surface),0_0_0_3.5px_var(--color-air-accent)]"
    : "opacity-[.32] grayscale";
  return (
    <li
      aria-label={rune.name}
      data-selected={selected}
      className="group relative grid place-items-center"
    >
      <RuneIcon
        rune={rune}
        className={`${size} bg-[#14141a] transition-[filter,opacity] duration-150 motion-reduce:transition-none ${look}`}
      />
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-10 -translate-x-1/2 rounded-[5px] bg-[#0f0f13] px-[7px] py-[3px] text-[10.5px] whitespace-nowrap text-air-text opacity-0 transition-opacity duration-100 group-hover:opacity-100 motion-reduce:transition-none"
      >
        {rune.name}
      </span>
    </li>
  );
}

function Row({ row, compact }: { row: RuneRow; compact: boolean }) {
  // 좁은 칸에서도 아이콘 크기(38/28/22)는 그대로, 핵심 줄(4개까지) 간격만 줄인다
  const gap = compact && row.kind === "keystone" ? "gap-1" : "gap-3.5";
  return (
    <ul className={`flex items-center justify-center ${gap}`}>
      {row.cells.map((cell, index) => (
        <Cell key={`${cell.rune.id}-${index}`} cell={cell} size={ICON_SIZE[row.kind]} />
      ))}
    </ul>
  );
}

interface ColumnProps {
  label: string;
  title: string;
  icon?: RuneInfo;
  caption?: string;
  /** 주 룬만 핵심 줄이 있다. 나머지 열은 그 자리를 비워 아래 3줄이 가로로 맞는다 */
  keystone?: RuneRow;
  rows: RuneRow[];
  compact: boolean;
}

function Column({ label, title, icon, caption, keystone, rows, compact }: ColumnProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`grid grid-rows-[24px_56px_repeat(3,44px)] items-center justify-items-center rounded-[10px] bg-white/[0.025] py-2.5 ${compact ? "px-1" : "px-2"}`}
    >
      <div className="flex items-center gap-1.5 text-xs font-semibold text-air-text">
        {icon && <RuneIcon rune={icon} className="size-[18px]" />}
        {title}
        {caption && !compact && (
          <span className="text-[11px] font-medium text-air-muted">{caption}</span>
        )}
      </div>
      {keystone ? (
        <Row row={keystone} compact={compact} />
      ) : (
        <span aria-hidden="true" data-testid="keystone-spacer" />
      )}
      {rows.map((row, index) => (
        <Row key={index} row={row} compact={compact} />
      ))}
    </div>
  );
}

function SpellsFoot({ spells }: { spells: SpellsView }) {
  return (
    <ul aria-label="지금 스펠" className="flex items-center gap-2 text-[11.5px] text-air-muted">
      {(
        [
          ["D", spells.d],
          ["F", spells.f],
        ] as const
      ).map(([key, spell], index) => (
        <li key={key} className={`flex items-center gap-2 ${index > 0 ? "ml-2" : ""}`}>
          <span className="grid size-[18px] place-items-center rounded-[5px] bg-air-surface-2 text-[10px] font-semibold text-air-text">
            {key}
          </span>
          <RuneIcon rune={spell} className="size-[22px]" square />
          <span>{spell.name}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * 룬 구조 카드: 고른 페이지를 게임처럼 3열(주 룬 · 보조 룬 · 파편)로, 아래에 지금 스펠.
 * 세 열의 줄 높이를 고정(머리 24 · 핵심 56 · 일반 44×3)해서 같은 줄이 가로로 맞는다.
 */
export function RuneTreeView({
  page,
  spells,
  compact = false,
}: {
  page: Recommendation | null;
  spells: SpellsView | null;
  /** 좁은 칸(룬·아이템 한 화면): 열 안쪽 여백·핵심 줄 간격을 줄이고 열 이름 옆 설명을 뺀다 */
  compact?: boolean;
}) {
  const { data: styles } = useRuneStyles();
  const tree = styles && page ? buildRuneTree(styles, page) : null;
  if (!tree && !spells) return null;
  const [keystone, ...primaryRows] = tree?.primary.rows ?? [];
  return (
    <section
      aria-label="룬 구조"
      className={`grid gap-3 rounded-xl bg-air-surface pt-3.5 pb-3 ${compact ? "px-3" : "px-4"}`}
    >
      {tree && (
        <div className={`grid grid-cols-[1.25fr_1fr_1fr] ${compact ? "gap-2" : "gap-2.5"}`}>
          <Column
            label={`주 룬 · ${tree.primary.style.name}`}
            title={tree.primary.style.name}
            icon={tree.primary.style}
            caption="주 룬"
            keystone={keystone}
            rows={primaryRows}
            compact={compact}
          />
          <Column
            label={`보조 룬 · ${tree.secondary.style.name}`}
            title={tree.secondary.style.name}
            icon={tree.secondary.style}
            caption="보조 룬"
            rows={tree.secondary.rows}
            compact={compact}
          />
          <Column label="파편" title="파편" rows={tree.shards} compact={compact} />
        </div>
      )}
      {spells && <SpellsFoot spells={spells} />}
    </section>
  );
}
