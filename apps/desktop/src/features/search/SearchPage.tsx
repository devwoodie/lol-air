import { parseRiotId } from "@lol-air/shared";
import { Search, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";
import { SummonerSkeleton } from "../summoner/SummonerSkeleton";
import { searchConfig } from "../../lib/search-config";
import { searchErrorMessage, useSearchSummoner } from "./queries";
import { addRecent, loadRecent, removeRecent, saveRecent } from "./recent";
import { SearchResult } from "./SearchResult";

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

/** 소환사 검색: 이름#태그 → 프로필·랭크·전적. 롤 연결과 무관하게 동작한다 */
export function SearchPage() {
  const { enabled } = searchConfig();
  const [text, setText] = useState("");
  const [riotId, setRiotId] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [recent, setRecent] = useState(loadRecent);

  if (!enabled) {
    return (
      <PageLayout title="검색">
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

  const run = (input: string) => {
    const parsed = parseRiotId(input.trim());
    if (!parsed) {
      setInvalid(true);
      return;
    }
    const normalized = `${parsed.gameName}#${parsed.tagLine}`;
    setInvalid(false);
    setText(normalized);
    setRiotId(normalized);
    updateRecent(addRecent(recent, normalized));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    run(text);
  };

  return (
    <PageLayout title="검색">
      <div className="flex flex-col gap-2">
        <form role="search" onSubmit={onSubmit} className="flex items-center gap-2">
          <span
            title="다른 지역은 나중에 열려요"
            className="rounded-md bg-air-surface px-2 py-1.5 text-[11px] font-semibold text-air-muted"
          >
            KR
          </span>
          <label className="flex flex-1 items-center gap-2 rounded-lg bg-air-surface px-3 py-1.5 focus-within:outline-2 focus-within:outline-air-accent">
            <Search className="size-3.5 text-air-faint" aria-hidden />
            <input
              type="search"
              aria-label="소환사 검색"
              placeholder="이름#태그"
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="w-full bg-transparent text-xs text-air-text outline-none placeholder:text-air-faint"
            />
          </label>
        </form>
        {invalid && <p className="text-[11px] text-air-loss">이름#태그 형식으로 입력해 주세요</p>}
        <RecentSearches
          items={recent}
          onPick={run}
          onRemove={(item) => updateRecent(removeRecent(recent, item))}
        />
      </div>
      {riotId && <SearchBody key={riotId.toLowerCase()} riotId={riotId} />}
    </PageLayout>
  );
}
