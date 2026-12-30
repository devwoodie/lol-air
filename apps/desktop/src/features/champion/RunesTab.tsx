import type { ChampSelectView, Recommendation } from "@lol-air/shared";
import { CircleAlert } from "lucide-react";
import { RuneCards } from "../runes/RuneCards";
import { RuneTreeView } from "../runes/RuneTreeView";

/** 아래 구조에 보여 줄 카드: 적용된 것, 없으면 맨 앞(추천 1번) */
function shownPage(view: ChampSelectView): Recommendation | null {
  const applied = view.recommendations.find((r) => r.index === view.appliedIndex);
  return applied ?? view.recommendations[0] ?? null;
}

/** 룬(왼쪽 열): 추천 카드 3개 + 룬 구조 + 지금 스펠. 챔피언 선택이 끝나면 보기 전용 */
export function RunesTab({ view, ended }: { view: ChampSelectView; ended: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[11.5px] text-air-muted">
        {ended ? (
          "게임 중에는 룬을 바꿀 수 없어요"
        ) : (
          <>
            <b className="font-medium text-air-text">LOL.AIR {view.championName}</b> 페이지에
            적용돼요
          </>
        )}
      </p>
      {view.error && !ended && (
        <p className="-mt-1.5 flex items-start gap-1.5 text-[11px] text-air-muted">
          <CircleAlert className="mt-px size-3 shrink-0 text-air-loss" aria-hidden />
          {view.error.message}
        </p>
      )}
      {view.recommendations.length > 0 ? (
        <RuneCards view={view} readOnly={ended} compact />
      ) : (
        <p className="text-xs text-air-faint">챔피언을 고르면 추천 룬이 나와요</p>
      )}
      <RuneTreeView page={shownPage(view)} spells={view.spells} compact />
    </div>
  );
}
