import { checkRiotId, type RiotIdProblem, type SearchSummoner } from "@lol-air/shared";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, RotateCw, Search, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";
import { SummonerSkeleton } from "../summoner/SummonerSkeleton";
import { searchConfig } from "../../lib/search-config";
import { useNavigationStore } from "../navigation/store";
import { suggest, useKnownPlayersStore, type KnownPlayer } from "./known-players";
import {
  searchErrorMessage,
  searchMatchesKey,
  searchSummonerKey,
  useSearchSummoner,
} from "./queries";
import { useSearchStore } from "./store";
import { addRecent, loadRecent, removeRecent, saveRecent } from "./recent";
import { SearchResult } from "./SearchResult";
import { SummonerCombobox } from "./SummonerCombobox";

const PROBLEM_MESSAGE: Record<RiotIdProblem, string> = {
  noHash: "이름#태그 형식으로 입력해 주세요",
  emptyName: "이름을 입력해 주세요(# 앞)",
  emptyTag: "태그를 입력해 주세요(# 뒤)",
  tooLong: "이름은 16자, 태그는 5자까지예요",
};

function RecentSearches({
  items,
  onPick,
  onRemove,
}: {
  items: string[];
  onPick: (riotId: string) => void;
  onRemove: (riotId: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <ul aria-label="최근 검색" className="flex flex-wrap gap-1.5">
      {items.map((riotId) => (
        <li key={riotId} className="flex items-center rounded-full bg-air-surface text-[11px]">
          <button
            type="button"
            onClick={() => onPick(riotId)}
            className="rounded-l-full py-1 pr-1 pl-2.5 text-air-muted hover:text-air-text focus-visible:outline-2 focus-visible:outline-air-accent"
          >
            {riotId}
          </button>
          <button
            type="button"
            aria-label={`${riotId} 지우기`}
            onClick={() => onRemove(riotId)}
            className="rounded-r-full py-1 pr-2 pl-1 text-air-faint hover:text-air-text focus-visible:outline-2 focus-visible:outline-air-accent"
          >
            <X className="size-3" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}

function SearchBody({ riotId }: { riotId: string }) {
  const summoner = useSearchSummoner(riotId);
  const found = summoner.data;
  useEffect(() => {
    if (!found) return;
    // 찾은 사람을 추천용으로 기억 (Riot 이 돌려준 정확한 이름#태그)
    useKnownPlayersStore.getState().remember([
      {
        riotId: `${found.gameName}#${found.tagLine}`,
        source: "recent",
        championId: null,
        profileIconId: found.profileIconId,
        at: Date.now(),
      },
    ]);
  }, [found]);
  if (summoner.isPending) {
    return (
      <div aria-label="검색 중" aria-busy="true">
        <SummonerSkeleton />
      </div>
    );
  }
  if (summoner.isError) {
    return (
      <p className="py-6 text-center text-xs text-air-muted">
        {searchErrorMessage(summoner.error)}
      </p>
    );
  }
  return <SearchResult summoner={summoner.data} />;
}

/** 화면을 떠날 때 본문(main) 스크롤 위치를 기억했다가, 돌아오면 되돌린다 */
function useRememberScroll(anchor: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const main = anchor.current?.closest("main");
    if (!main) return;
    main.scrollTop = useSearchStore.getState().scrollTop;
    return () => useSearchStore.getState().setScrollTop(main.scrollTop);
  }, [anchor]);
}

/** 지금 소환사를 다시 불러오기 (소환사·목록 캐시 무효화) */
function RefreshButton({ riotId }: { riotId: string }) {
  const queryClient = useQueryClient();
  const refresh = () => {
    const summoner = queryClient.getQueryData<SearchSummoner>(searchSummonerKey(riotId));
    void queryClient.invalidateQueries({ queryKey: searchSummonerKey(riotId) });
    if (summoner)
      void queryClient.invalidateQueries({ queryKey: searchMatchesKey(summoner.puuid) });
  };
  return (
    <button
      type="button"
      aria-label="새로고침"
      title="다시 불러오기"
      onClick={refresh}
      className="grid size-6 place-items-center rounded-md text-air-faint hover:bg-air-surface hover:text-air-accent focus-visible:outline-2 focus-visible:outline-air-accent"
    >
      <RotateCw className="size-3.5" aria-hidden />
    </button>
  );
}

/** 소환사 검색: 이름#태그 → 프로필·랭크·전적. 롤 연결과 무관하게 동작한다. 앱이 아는 이름으로 추천.
 * 입력값·지금 소환사·이전 소환사·펼친 경기·스크롤은 검색 store 에 있어 다른 메뉴에 갔다 와도 그대로다. */
export function SearchPage() {
  const { enabled } = searchConfig();
  const { text, riotId, history, setText, show, popHistory } = useSearchStore();
  const [problem, setProblem] = useState<RiotIdProblem | null>(null);
  const [recent, setRecent] = useState(loadRecent);
  const pendingSearch = useNavigationStore((state) => state.pendingSearch);
  const known = useKnownPlayersStore((state) => state.players);
  const anchor = useRef<HTMLDivElement>(null);
  useRememberScroll(anchor);
  const suggestions = useMemo(() => {
    // 예전 최근 검색(이름만 저장)도 후보로, 기억한 사람보다 뒤에
    const fromRecent: KnownPlayer[] = recent.map((riotId, index) => ({
      riotId,
      source: "recent",
      championId: null,
      profileIconId: null,
      at: -index,
    }));
    const seen = new Set(known.map((player) => player.riotId.toLowerCase()));
    return suggest(
      [...known, ...fromRecent.filter((player) => !seen.has(player.riotId.toLowerCase()))],
      text,
    );
  }, [known, recent, text]);

  // 경기 상세에서 이름을 누르면 그 이름으로 바로 검색 (이 화면에 있을 때도 새 검색)
  const runRef = useRef<(input: string) => void>(() => {});
  useEffect(() => {
    if (!pendingSearch) return;
    const next = useNavigationStore.getState().takePendingSearch();
    if (next) runRef.current(next);
  }, [pendingSearch]);

  if (!enabled) {
    return (
      <PageLayout title="소환사 검색" icon={Search}>
        <EmptyState
          icon={Search}
          title="소환사 검색"
          description="Riot 정식 API 키 승인 후 열려요"
        />
      </PageLayout>
    );
  }

  const updateRecent = (next: string[]) => {
    setRecent(next);
    saveRecent(next);
  };

  /** 검색. 다른 소환사로 바뀌면 지금 소환사를 "이전"에 쌓는다(뒤로 가기는 쌓지 않음) */
  const run = (input: string, { keepHistory = true } = {}) => {
    const checked = checkRiotId(input);
    if (!checked.ok) {
      setProblem(checked.reason);
      return;
    }
    const normalized = `${checked.riotId.gameName}#${checked.riotId.tagLine}`;
    setProblem(null);
    show(normalized, keepHistory);
    updateRecent(addRecent(recent, normalized));
  };

  runRef.current = run;

  const goBack = () => {
    const previous = popHistory();
    if (previous) run(previous, { keepHistory: false });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    run(text);
  };

  return (
    <PageLayout
      title="소환사 검색"
      icon={Search}
      actions={riotId ? <RefreshButton riotId={riotId} /> : undefined}
    >
      <div ref={anchor} className="flex flex-col gap-2">
        <form role="search" onSubmit={onSubmit} className="flex items-center gap-2">
          <span
            title="다른 지역은 나중에 열려요"
            className="rounded-md bg-air-surface px-2 py-1.5 text-[11px] font-semibold text-air-muted"
          >
            KR
          </span>
          <SummonerCombobox
            value={text}
            onChange={setText}
            onSearch={run}
            suggestions={suggestions}
          />
        </form>
        {problem && (
          <p role="alert" className="text-[11px] text-air-loss">
            {PROBLEM_MESSAGE[problem]}
          </p>
        )}
        <RecentSearches
          items={recent}
          onPick={run}
          onRemove={(item) => updateRecent(removeRecent(recent, item))}
        />
      </div>
      {history.length > 0 && (
        <button
          type="button"
          onClick={goBack}
          className="-mb-2 flex items-center gap-1 self-start rounded-md px-1.5 py-0.5 text-[11px] text-air-muted hover:bg-air-surface hover:text-air-text focus-visible:outline-2 focus-visible:outline-air-accent"
        >
          <ArrowLeft className="size-3" aria-hidden />
          이전 소환사 <span className="text-air-text">{history.at(-1)}</span>
        </button>
      )}
      {riotId && <SearchBody key={riotId.toLowerCase()} riotId={riotId} />}
    </PageLayout>
  );
}
