import type { SearchSummoner } from "@lol-air/shared";
import { RotateCw } from "lucide-react";
import { MatchDetailContent, useRememberDetailPlayers } from "../matches/MatchDetailView";
import { MatchRow } from "../matches/MatchRow";
import { ProfileCard } from "../summoner/ProfileCard";
import { RankCard } from "../summoner/RankCard";
import { searchErrorMessage, useSearchMatchDetail, useSearchMatches } from "./queries";
import { useSearchStore } from "./store";

function SearchMatchDetail({ matchId, puuid }: { matchId: string; puuid: string }) {
  const { data, isError, isPending } = useSearchMatchDetail(matchId, puuid);
  useRememberDetailPlayers(data, "seen");
  return <MatchDetailContent detail={data} isError={isError} isPending={isPending} />;
}

function RetryLine({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <p className="flex items-center gap-2 py-2 text-xs text-air-muted">
      {message}
      <button
        type="button"
        onClick={onRetry}
        className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-air-text hover:bg-air-surface-2 focus-visible:outline-2 focus-visible:outline-air-accent"
      >
        <RotateCw className="size-3" aria-hidden />
        다시 시도
      </button>
    </p>
  );
}

const SKELETON_ROWS = [0, 1, 2, 3, 4];

function MatchesSkeleton() {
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

function SearchMatches({ puuid }: { puuid: string }) {
  const matches = useSearchMatches(puuid);
  const expanded = useSearchStore((state) => state.expanded);
  const setExpanded = useSearchStore((state) => state.setExpanded);

  if (matches.isPending) return <MatchesSkeleton />;
  if (matches.isError && !matches.data) {
    return (
      <RetryLine
        message={searchErrorMessage(matches.error)}
        onRetry={() => void matches.refetch()}
      />
    );
  }
  const rows = matches.data.pages.flat();
  if (rows.length === 0) {
    return <p className="py-3 text-center text-xs text-air-faint">최근 경기가 없어요</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <ul aria-label="검색 전적" className="flex flex-col gap-1.5">
        {rows.map((match) => {
          const id = match.matchId ?? String(match.gameId);
          return (
            <MatchRow
              key={id}
              match={match}
              expanded={expanded === id}
              onToggle={() => setExpanded(expanded === id ? null : id)}
            >
              <SearchMatchDetail matchId={id} puuid={puuid} />
            </MatchRow>
          );
        })}
      </ul>
      {matches.isFetchNextPageError && (
        <RetryLine
          message={searchErrorMessage(matches.error)}
          onRetry={() => void matches.fetchNextPage()}
        />
      )}
      {matches.hasNextPage && !matches.isFetchNextPageError && (
        <button
          type="button"
          onClick={() => void matches.fetchNextPage()}
          disabled={matches.isFetchingNextPage}
          aria-busy={matches.isFetchingNextPage}
          className="self-center rounded-md px-3 py-1.5 text-[11.5px] text-air-muted hover:bg-air-surface hover:text-air-text focus-visible:outline-2 focus-visible:outline-air-accent disabled:opacity-60"
        >
          {matches.isFetchingNextPage ? "불러오는 중이에요" : "더 보기"}
        </button>
      )}
    </div>
  );
}

/** 검색 결과: 프로필 · 솔로/자유 랭크 · 전적(10판씩) */
export function SearchResult({ summoner }: { summoner: SearchSummoner }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <ProfileCard summoner={summoner} />
        <RankCard title="솔로 랭크" rank={summoner.ranks.solo} />
        <RankCard title="자유 랭크" rank={summoner.ranks.flex} />
      </div>
      <SearchMatches puuid={summoner.puuid} />
    </div>
  );
}
