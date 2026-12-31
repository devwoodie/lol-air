import { LcuEventSchema, RankedStatsSchema, SummonerSchema } from "@lol-air/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { lcu, onLcuEvent } from "../../lib/tauri";
import { useConnectionStore } from "../connection/store";

const LCU_KEY = ["lcu"] as const;
const SUMMONER_KEY = [...LCU_KEY, "summoner"] as const;
const RANKED_KEY = [...LCU_KEY, "ranked"] as const;

/** 최근 전적·내 챔피언 기록 (matches/queries, champion/queries 와 같은 앞부분) */
const MATCHES_KEY = [...LCU_KEY, "matches"] as const;

/**
 * lcu://event 의 uri 앞부분 → 다시 불러올 쿼리.
 * 랭크가 바뀌면(게임이 끝나고 LP 반영) 전적도 다시 받는다: 방금 끝난 경기가 게임 끝 단계보다 늦게 목록에 오를 수 있어서.
 */
const INVALIDATE_BY_URI = [
  { prefix: "/lol-summoner/v1/current-summoner", queryKey: SUMMONER_KEY },
  { prefix: "/lol-ranked/v1/current-ranked-stats", queryKey: RANKED_KEY },
  { prefix: "/lol-ranked/v1/current-ranked-stats", queryKey: MATCHES_KEY },
] as const;

function useIsConnected() {
  return useConnectionStore((state) => state.status === "connected");
}

export function useCurrentSummoner() {
  return useQuery({
    queryKey: SUMMONER_KEY,
    queryFn: async () => SummonerSchema.parse(await lcu.currentSummoner()),
    enabled: useIsConnected(),
  });
}

export function useRankedStats() {
  return useQuery({
    queryKey: RANKED_KEY,
    queryFn: async () => RankedStatsSchema.parse(await lcu.rankedStats()),
    enabled: useIsConnected(),
  });
}

/**
 * LCU 이벤트가 오면 해당 쿼리를 다시 불러오고, 연결이 끊기면 받아 둔 값을 지운다
 * (다른 계정으로 다시 켰을 때 이전 정보가 보이지 않게).
 */
export function useLcuQuerySync() {
  const queryClient = useQueryClient();
  const connected = useIsConnected();

  useEffect(
    () =>
      onLcuEvent((payload) => {
        const parsed = LcuEventSchema.safeParse(payload);
        if (!parsed.success) return;
        INVALIDATE_BY_URI.filter(({ prefix }) => parsed.data.uri.startsWith(prefix)).forEach(
          ({ queryKey }) => void queryClient.invalidateQueries({ queryKey }),
        );
      }),
    [queryClient],
  );

  useEffect(() => {
    if (!connected) queryClient.removeQueries({ queryKey: LCU_KEY });
  }, [connected, queryClient]);
}
