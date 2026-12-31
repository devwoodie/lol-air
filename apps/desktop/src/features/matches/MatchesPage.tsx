import { History, RotateCw } from "lucide-react";
import { useState } from "react";
import { useNavigationStore } from "../navigation/store";
import { EmptyState } from "../../components/EmptyState";
import { MatchDetailView } from "./MatchDetailView";
import { MatchRow } from "./MatchRow";
import { useRecentMatches } from "./queries";
import { SummaryBar } from "./SummaryBar";

const SKELETON_ROWS = [0, 1, 2, 3, 4, 5];

function Skeleton() {
  return (
    <div aria-label="전적 불러오는 중" aria-busy="true" className="flex flex-col gap-1.5">
      {SKELETON_ROWS.map((row) => (
        <div
          key={row}
          className="h-14 animate-pulse rounded-lg bg-air-surface motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

/** 전적: 내 최근 20판(LCU). 목록만 안쪽 스크롤, 한 줄을 누르면 그 아래 상세(한 번에 하나) */
export function MatchesPage() {
  const { data: matches, isError, isPending, refetch } = useRecentMatches();
  // 홈에서 줄을 눌러 왔으면 그 경기를 펼친 채로 (한 번만)
  const [initial] = useState(() => useNavigationStore.getState().takePendingMatch());
  const [expanded, setExpanded] = useState<number | null>(initial);

  return (
    <div className="flex h-full flex-col gap-3 p-5">
      <h1 className="flex items-center gap-1.5 text-sm font-semibold text-air-text">
        <History className="size-3.5 text-air-accent" strokeWidth={2} aria-hidden />
        전적
      </h1>
      {isError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
          <p className="text-xs text-air-muted">전적을 불러오지 못했어요</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-air-text hover:bg-air-surface-2 focus-visible:outline-2 focus-visible:outline-air-accent"
          >
            <RotateCw className="size-3" aria-hidden />
            다시 시도
          </button>
        </div>
      ) : isPending ? (
        <Skeleton />
      ) : matches.length === 0 ? (
        <EmptyState icon={History} title="최근 경기가 없어요" preparing={false} />
      ) : (
        <>
          <SummaryBar matches={matches} />
          <ul
            aria-label="최근 경기"
            className="-mr-2 flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-2"
          >
            {matches.map((match) => (
              <MatchRow
                key={match.gameId}
                match={match}
                expanded={expanded === match.gameId}
                scrollOnMount={initial === match.gameId}
                onToggle={() =>
                  setExpanded((current) => (current === match.gameId ? null : match.gameId))
                }
              >
                <MatchDetailView gameId={match.gameId} />
              </MatchRow>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
