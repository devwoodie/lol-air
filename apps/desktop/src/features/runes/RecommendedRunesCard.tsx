import type { ChampSelectView, Recommendation } from "@lol-air/shared";
import { CircleAlert } from "lucide-react";
import { useId } from "react";
import { RuneIcon } from "../../components/RuneIcon";
import { positionLabel } from "./position";
import { useApplyRunes } from "./useChampSelect";

interface RecommendationButtonProps {
  recommendation: Recommendation;
  applied: boolean;
  detailed: boolean;
  pending: boolean;
  onApply: (index: number) => void;
}

function RecommendationButton({
  recommendation,
  applied,
  detailed,
  pending,
  onApply,
}: RecommendationButtonProps) {
  const { keystone, primaryStyle, subStyle, perks, applicable } = recommendation;
  return (
    <button
      type="button"
      aria-pressed={applied}
      disabled={!applicable || pending}
      onClick={() => onApply(recommendation.index)}
      className={`relative flex min-w-0 flex-col gap-2 rounded-lg p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-air-accent disabled:cursor-not-allowed disabled:opacity-50 ${applied ? "bg-air-accent/10" : "bg-air-surface-2/50 hover:bg-air-surface-2"}`}
    >
      {applied && (
        <span className="absolute top-1.5 right-1.5 rounded bg-air-accent px-1 text-[10px] font-medium text-air-on-accent">
          적용됨
        </span>
      )}
      <div className="flex items-center gap-2">
        <RuneIcon rune={keystone} className="size-8" />
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-air-text">{keystone.name || "추천 룬"}</p>
          <div className="mt-1 flex items-center gap-1">
            <RuneIcon rune={primaryStyle} className="size-3.5" />
            <RuneIcon rune={subStyle} className="size-3.5" />
            <span className="truncate text-[10px] text-air-muted">
              {primaryStyle.name} · {subStyle.name}
            </span>
          </div>
        </div>
      </div>
      {detailed && (
        <ul aria-label={`${keystone.name} 룬 9개`} className="flex flex-wrap gap-1">
          {perks.map((perk, index) => (
            <li key={`${perk.id}-${index}`}>
              <RuneIcon rune={perk} className="size-5" />
            </li>
          ))}
        </ul>
      )}
    </button>
  );
}

/** 추천 룬 3개. 누르면 "LOL.AIR 챔피언" 페이지에 쓴다. */
export function RecommendedRunesCard({
  view,
  detailed = false,
  className = "",
}: {
  view: ChampSelectView;
  detailed?: boolean;
  className?: string;
}) {
  const titleId = useId();
  const apply = useApplyRunes();
  const position = positionLabel(view.position);
  const title = ["추천 룬 ·", view.championName ?? "챔피언 고르는 중", position]
    .filter(Boolean)
    .join(" ");

  return (
    <section aria-labelledby={titleId} className={`rounded-xl bg-air-surface p-3 ${className}`}>
      <h2 id={titleId} className="text-[11px] text-air-muted">
        {title}
      </h2>
      {view.recommendations.length === 0 ? (
        <p className="mt-2 text-xs text-air-faint">챔피언을 고르면 추천 룬이 나와요</p>
      ) : (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {view.recommendations.map((recommendation) => (
            <RecommendationButton
              key={recommendation.index}
              recommendation={recommendation}
              applied={view.appliedIndex === recommendation.index}
              detailed={detailed}
              pending={apply.isPending}
              onApply={(index) => apply.mutate(index)}
            />
          ))}
        </div>
      )}
      {view.error && (
        <p className="mt-2 flex items-start gap-1.5 text-[11px] text-air-muted">
          <CircleAlert className="mt-px size-3 shrink-0 text-air-loss" aria-hidden />
          {view.error.message}
        </p>
      )}
    </section>
  );
}
