import type { GameMap, RuneInfo } from "@lol-air/shared";
import { ShoppingBag } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import { RuneIcon } from "../../components/RuneIcon";
import { useItemBuild } from "./queries";

function ItemIcon({ item, count = 1 }: { item: RuneInfo; count?: number }) {
  return (
    <span className="group relative grid place-items-center">
      <RuneIcon rune={item} className="size-7 bg-[#14141a]" square />
      {count > 1 && (
        <span className="absolute -right-1 -bottom-1 rounded bg-air-bg px-1 text-[10px] leading-tight font-semibold text-air-text">
          ×{count}
        </span>
      )}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-10 -translate-x-1/2 rounded-[5px] bg-[#0f0f13] px-[7px] py-[3px] text-[10.5px] whitespace-nowrap text-air-text opacity-0 transition-opacity duration-100 group-hover:opacity-100 motion-reduce:transition-none"
      >
        {item.name || `아이템 ${item.id}`}
      </span>
    </span>
  );
}

/** 아이템(오른쪽 열): Riot 게임 속 추천 아이템 — 시작 아이템 조합, 추천 순서 단계를 세로로 */
export function ItemsTab({
  championId,
  position,
  map,
}: {
  championId: number;
  position: string | null;
  map: GameMap;
}) {
  const { data: build, isError, isPending } = useItemBuild(championId, position, map);
  if (isError) {
    return (
      <EmptyState icon={ShoppingBag} title="추천 아이템을 불러오지 못했어요" preparing={false} />
    );
  }
  if (isPending || !build) {
    return <p className="text-xs text-air-faint">추천 아이템을 불러오는 중이에요</p>;
  }
  if (build.starting.length === 0 && build.stages.length === 0) {
    return <EmptyState icon={ShoppingBag} title="추천 아이템이 없어요" preparing={false} />;
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[11px] text-air-muted">시작 아이템</h2>
        <ul aria-label="시작 아이템" className="flex flex-wrap gap-1.5">
          {build.starting.map((bundle, index) => (
            <li
              key={index}
              aria-label={`조합 ${index + 1}`}
              className="flex items-center gap-1.5 rounded-lg bg-air-surface px-2 py-1.5"
            >
              {bundle.map((stack) => (
                <ItemIcon key={stack.item.id} item={stack.item} count={stack.count} />
              ))}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-[11px] text-air-muted">추천 순서</h2>
        <ol aria-label="추천 순서" className="flex flex-col gap-1.5">
          {build.stages.map((stage, index) => (
            <li
              key={index}
              aria-label={`${index + 1}단계`}
              className="flex items-center gap-2.5 rounded-lg bg-air-surface px-2 py-1.5"
            >
              <span className="w-3 shrink-0 text-center text-[10px] text-air-faint">
                {index + 1}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {stage.map((item) => (
                  <ItemIcon key={item.id} item={item} />
                ))}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-[11px] text-air-faint">Riot 게임 속 추천 아이템이에요</p>
    </div>
  );
}
