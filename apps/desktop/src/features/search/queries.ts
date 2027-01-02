import { MatchDetailSchema, MatchListSchema, SearchSummonerSchema } from "@lol-air/shared";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ZodError } from "zod";
import { searchConfig } from "../../lib/search-config";
import { KEEP_ONCE_NAMED } from "../../lib/names-ready";
import { searchApi } from "../../lib/tauri";

const PAGE_SIZE = 10;
/** 검색은 KR 고정 (다른 지역은 나중) */
export const SEARCH_PLATFORM = "kr";

/** 소환사·목록: 몇 분 동안은 다시 묻지 않는다(새로고침 버튼으로 바로 다시) */
const SUMMONER_STALE_MS = 5 * 60_000;
/** 앱이 켜져 있는 동안은 화면을 떠나도 캐시를 지우지 않는다(더 보기로 받은 페이지 포함) */
const KEEP_WHILE_RUNNING = Infinity;

export const searchSummonerKey = (riotId: string) => ["search", "summoner", riotId.toLowerCase()];
export const searchMatchesKey = (puuid: string) => ["search", "matches", puuid];

export function useSearchSummoner(riotId: string | null) {
  const { apiBase } = searchConfig();
  return useQuery({
    queryKey: searchSummonerKey(riotId ?? ""),
    queryFn: async () =>
      SearchSummonerSchema.parse(await searchApi.summoner(apiBase, riotId ?? "", SEARCH_PLATFORM)),
    enabled: riotId !== null,
    staleTime: SUMMONER_STALE_MS,
    gcTime: KEEP_WHILE_RUNNING,
  });
}

/** 10판씩. 마지막 묶음이 10판보다 적으면 끝 */
export function useSearchMatches(puuid: string | null) {
  const { apiBase } = searchConfig();
  return useInfiniteQuery({
    queryKey: searchMatchesKey(puuid ?? ""),
    queryFn: async ({ pageParam }) =>
      MatchListSchema.parse(await searchApi.matches(apiBase, puuid ?? "", pageParam)),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.length === PAGE_SIZE ? pages.length * PAGE_SIZE : undefined,
    enabled: puuid !== null,
    staleTime: SUMMONER_STALE_MS,
    gcTime: KEEP_WHILE_RUNNING,
  });
}

/** 끝난 경기 (Rust SQLite 에도 저장돼 있다) */
export function useSearchMatchDetail(matchId: string, puuid: string) {
  const { apiBase } = searchConfig();
  return useQuery({
    queryKey: ["search", "detail", matchId, puuid],
    queryFn: async () => MatchDetailSchema.parse(await searchApi.detail(apiBase, matchId, puuid)),
    ...KEEP_ONCE_NAMED,
    gcTime: KEEP_WHILE_RUNNING,
  });
}

const UNREACHABLE = "검색 서버에 연결할 수 없어요";

const MESSAGES: Record<string, string> = {
  notFound: "소환사를 찾을 수 없어요",
  rateLimited: "잠시 후 다시 시도해 주세요",
  unreachable: UNREACHABLE,
  notConfigured: "검색 서버 설정이 아직 안 됐어요",
  invalid: "이름#태그 형식으로 입력해 주세요",
};

/** Rust 오류 { kind, message } → 화면 문구 */
export function searchErrorMessage(error: unknown): string {
  // 응답 모양이 다르면 그 주소에 우리 검색 서버가 아닌 다른 서버가 떠 있는 것
  if (error instanceof ZodError) return UNREACHABLE;
  const kind =
    typeof error === "object" && error !== null && "kind" in error ? String(error.kind) : "";
  return MESSAGES[kind] ?? "검색 결과를 불러오지 못했어요";
}
