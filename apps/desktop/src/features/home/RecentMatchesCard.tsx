import type { MatchSummary } from "@lol-air/shared";
import { ChevronRight, RotateCw } from "lucide-react";
import { useId } from "react";
import { MatchLine } from "../matches/MatchLine";
import { useRecentMatches } from "../matches/queries";
import { summarize } from "../matches/summary";
import { useNavigationStore } from "../navigation/store";

const HOME_ROWS = 5;
const SKELETON = Array.from({ length: HOME_ROWS }, (_, index) => index);

function Row({ match }: { match: MatchSummary }) {
  const openMatch = useNavigationStore((state) => state.openMatch);
  // 홈에서는 펼치지 않고, 전적 메뉴로 가서 그 경기를 펼친다
  return (
    <li>
      <MatchLine match={match} onClick={() => openMatch(match.gameId)} />
    </li>
  );
}

function Body() {
  const { data: matches, isError, isPending, refetch } = useRecentMatches();
  if (isError) {
    return (
      <p className="flex items-center gap-2 text-xs text-air-muted">
        전적을 불러오지 못했어요
        <button
          type="button"
          onClick={() => void refetch()}
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-air-text hover:bg-air-surface-2 focus-visible:outline-2 focus-visible:outline-air-accent"
        >
          <RotateCw className="size-3" aria-hidden />
          다시 시도
        </button>
      </p>
    );
  }
  if (isPending) {
    return (
      <div aria-label="최근 전적 불러오는 중" aria-busy="true" className="flex flex-col gap-1">
        {SKELETON.map((row) => (
          <div
            key={row}
            className="h-14 animate-pulse rounded-lg bg-air-surface-2/50 motion-reduce:animate-none"
          />
        ))}
      </div>
    );
  }
  if (matches.length === 0) {
    return <p className="py-3 text-center text-xs text-air-faint">최근 경기가 없어요</p>;
  }
  return (
    <ul aria-label="최근 경기" className="flex flex-col gap-1">
      {matches.slice(0, HOME_ROWS).map((match) => (
        <Row key={match.gameId} match={match} />
      ))}
    </ul>
  );
}

/** 홈 최근 전적: 최근 5판을 전적 화면과 같은 줄로. 누르면 전적 메뉴에서 그 경기를 펼친다 */
export function RecentMatchesCard({ className = "" }: { className?: string }) {
  const titleId = useId();
  const navigate = useNavigationStore((state) => state.navigate);
  const { data: matches } = useRecentMatches();
  const summary = matches ? summarize(matches) : null;
  return (
    <section
      aria-labelledby={titleId}
      className={`flex flex-col gap-2 rounded-xl bg-air-surface p-3 ${className}`}
    >
      <div className="flex items-center gap-2">
        <h2 id={titleId} className="text-[11px] text-air-muted">
          최근 전적
        </h2>
        {summary && (
          <span
            aria-label={`최근 ${summary.games}판 요약`}
            className="text-[10.5px] text-air-faint"
          >
            {summary.games}판 {summary.wins}승 {summary.losses}패{" "}
            <span className={summary.winRate >= 50 ? "text-air-win" : "text-air-loss"}>
              {summary.winRate}%
            </span>
          </span>
        )}
        <button
          type="button"
          onClick={() => navigate("matches")}
          className="ml-auto flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10.5px] text-air-muted hover:bg-air-surface-2 hover:text-air-text focus-visible:outline-2 focus-visible:outline-air-accent"
        >
          전체 보기
          <ChevronRight className="size-3" aria-hidden />
        </button>
      </div>
      <Body />
    </section>
  );
}
