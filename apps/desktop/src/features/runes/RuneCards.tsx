import type { ChampSelectView, Recommendation } from "@lol-air/shared";
import { RuneIcon } from "../../components/RuneIcon";
import { useApplyRunes } from "./useChampSelect";

interface RuneCardProps {
  recommendation: Recommendation;
  applied: boolean;
  /** 이 카드를 적용하는 중 */
  busy: boolean;
  /** 챔피언 선택이 끝나 클라이언트가 룬을 못 바꾼다: 보기 전용 */
  readOnly: boolean;
  /** 좁은 칸: 핵심 룬 아이콘 + 이름만 */
  compact: boolean;
  onApply: () => void;
}

function RuneCard({ recommendation, applied, busy, readOnly, compact, onApply }: RuneCardProps) {
  const { index, keystone, primaryStyle, subStyle, applicable } = recommendation;
  const tone = applied
    ? "bg-[color-mix(in_srgb,var(--color-air-accent)_11%,var(--color-air-surface))]"
    : `bg-air-surface ${readOnly ? "" : "hover:bg-[#2c2c35]"}`;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={applied}
      aria-busy={busy}
      aria-disabled={readOnly || undefined}
      // 진짜로 못 쓰는 경우(룬 9개가 아님)만 disabled. 요청 중에는 disabled 로 바꾸지 않아 금지 커서가 깜빡이지 않는다
      disabled={!applicable}
      onClick={readOnly ? undefined : onApply}
      className={`relative grid min-h-[58px] grid-cols-[36px_1fr] items-center gap-x-2.5 rounded-[10px] px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-air-accent disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none ${tone}`}
    >
      <RuneIcon rune={keystone} className="size-9 bg-[#14141a]" />
      <div className="min-w-0 pr-10">
        <p className="truncate text-[12.5px] font-semibold text-air-text">
          {keystone.name || "추천 룬"}
        </p>
        {!compact && (
          <div className="mt-1 flex items-center gap-1 text-[11px] text-air-muted">
            <RuneIcon rune={primaryStyle} className="size-3.5" />
            <RuneIcon rune={subStyle} className="size-3.5" />
            <span className="truncate">
              {primaryStyle.name} · {subStyle.name}
            </span>
          </div>
        )}
      </div>
      <span
        className={`absolute top-2 right-[9px] rounded-full px-1.5 py-[3px] text-[10px] leading-none ${applied ? "bg-air-accent font-semibold text-air-on-accent" : "bg-air-surface-2 text-air-muted"}`}
      >
        {applied ? "적용됨" : `추천 ${index + 1}`}
      </span>
    </button>
  );
}

/** 추천 룬 3개를 같은 높이 한 줄 카드로. 누르면 "LOL.AIR 챔피언" 페이지에 쓴다(보기 전용이면 안 씀). */
export function RuneCards({
  view,
  readOnly = false,
  compact = false,
}: {
  view: ChampSelectView;
  readOnly?: boolean;
  /** 좁은 칸: 카드에 핵심 룬 아이콘 + 이름만 */
  compact?: boolean;
}) {
  const apply = useApplyRunes();
  return (
    <div role="radiogroup" aria-label="룬 선택" className="grid grid-cols-3 gap-2">
      {view.recommendations.map((recommendation) => (
        <RuneCard
          key={recommendation.index}
          recommendation={recommendation}
          applied={view.appliedIndex === recommendation.index}
          busy={apply.isPending && apply.variables === recommendation.index}
          readOnly={readOnly}
          compact={compact}
          onApply={() => {
            // 요청 중에는 다른 카드를 눌러도 무시한다 (중복 적용 방지)
            if (!apply.isPending) apply.mutate(recommendation.index);
          }}
        />
      ))}
    </div>
  );
}
