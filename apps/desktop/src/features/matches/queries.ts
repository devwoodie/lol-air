import { MatchDetailSchema, MatchListSchema } from "@lol-air/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { KEEP_ONCE_NAMED } from "../../lib/names-ready";
import { matchesApi, onMatchesChanged } from "../../lib/tauri";
import { useConnectionStore } from "../connection/store";

/** "lcu" 아래라 연결이 끊기면 지워진다 (useLcuQuerySync) */
const MATCHES_KEY = ["lcu", "matches"] as const;

function useIsConnected() {
  return useConnectionStore((state) => state.status === "connected");
}

export function useRecentMatches() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onMatchesChanged(() => {
        void queryClient.invalidateQueries({ queryKey: [...MATCHES_KEY, "recent"] });
      }),
    [queryClient],
  );
  return useQuery({
    queryKey: [...MATCHES_KEY, "recent"],
    queryFn: async () => MatchListSchema.parse(await matchesApi.recent()),
    enabled: useIsConnected(),
  });
}

/** 끝난 경기라 바뀌지 않는다 (이름이 비어 왔을 때만 다시 받는다) */
export function useMatchDetail(gameId: number) {
  return useQuery({
    queryKey: [...MATCHES_KEY, "detail", gameId],
    queryFn: async () => MatchDetailSchema.parse(await matchesApi.detail(gameId)),
    enabled: useIsConnected(),
    ...KEEP_ONCE_NAMED,
  });
}
