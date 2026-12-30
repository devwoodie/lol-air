import type { ChampSelectView, Recommendation } from "@lol-air/shared";
import { CircleAlert, ComponentIcon } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";
import { positionLabel } from "./position";
import { RuneCards } from "./RuneCards";
import { RuneTreeView } from "./RuneTreeView";
import { useChampSelect } from "./useChampSelect";

/** 아래 구조에 보여 줄 카드: 적용된 것, 없으면 맨 앞(추천 1번) */
function shownPage(view: ChampSelectView): Recommendation | null {
  const applied = view.recommendations.find((r) => r.index === view.appliedIndex);
  return applied ?? view.recommendations[0] ?? null;
}

/** 챔피언 선택 중: 머리줄 + 추천 카드 3개 + 룬 구조(지금 스펠) */
function ChampSelectRunes({ view }: { view: ChampSelectView }) {
  const title = ["룬 ·", view.championName ?? "챔피언 고르는 중", positionLabel(view.position)]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="flex min-h-full flex-col gap-3.5 p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-sm font-semibold text-air-text">{title}</h1>
        {view.championName && (
          <p className="text-[11.5px] text-air-muted">
            <b className="font-medium text-air-text">LOL.AIR {view.championName}</b> 페이지에
            적용돼요
          </p>
        )}
      </div>
      {view.error && (
        <p className="-mt-1.5 flex items-start gap-1.5 text-[11px] text-air-muted">
          <CircleAlert className="mt-px size-3 shrink-0 text-air-loss" aria-hidden />
          {view.error.message}
        </p>
      )}
      {view.recommendations.length > 0 ? (
        <RuneCards view={view} />
      ) : (
        <p className="text-xs text-air-faint">챔피언을 고르면 추천 룬이 나와요</p>
      )}
      <RuneTreeView page={shownPage(view)} spells={view.spells} />
    </div>
  );
}

export function RunesPage() {
  const { data: view } = useChampSelect();
  if (view?.active) return <ChampSelectRunes view={view} />;
  return (
    <PageLayout title="룬">
      <EmptyState
        icon={ComponentIcon}
        title="추천 룬"
        description="챔피언 선택이 시작되면 추천 룬이 여기 나와요"
        preparing={false}
      />
    </PageLayout>
  );
}
