import {
  ChampionDetailsSchema,
  ChampionRecordSchema,
  ItemBuildSchema,
  type GameMap,
} from "@lol-air/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { KEEP_ONCE_NAMED } from "../../lib/names-ready";
import { championApi, onMatchesChanged } from "../../lib/tauri";
import { useConnectionStore } from "../connection/store";

/** 챔피언 정보(칭호·얼굴·스킬). 챔피언별로 앱 실행 중 한 번 */
export function useChampionDetails(championId: number) {
  const connected = useConnectionStore((state) => state.status === "connected");
  return useQuery({
    queryKey: ["lcu", "champion", championId, "details"],
    queryFn: async () => ChampionDetailsSchema.parse(await championApi.details(championId)),
    enabled: connected,
    staleTime: Infinity,
  });
}

/** Riot 게임 속 추천 아이템. 챔피언·맵·포지션별로 한 번 (칼바람·아수라장은 포지션 없이) */
export function useItemBuild(championId: number, position: string | null, map: GameMap) {
  const connected = useConnectionStore((state) => state.status === "connected");
  const usedPosition = map === "summonersRift" ? position : null;
  return useQuery({
    queryKey: ["lcu", "champion", championId, "items", map, usedPosition],
    queryFn: async () =>
      ItemBuildSchema.parse(await championApi.itemBuild(championId, usedPosition, map)),
    enabled: connected,
    ...KEEP_ONCE_NAMED,
  });
}

/** 내 최근 전적에서 그 챔피언·그 맵 기록. 게임이 끝나 전적이 바뀌면 다시 받는다 */
export function useChampionRecord(championId: number, map: GameMap) {
  const connected = useConnectionStore((state) => state.status === "connected");
  const queryClient = useQueryClient();
  const queryKey = ["lcu", "matches", "championRecord", championId, map] as const;
  useEffect(
    () =>
      onMatchesChanged(() => {
        void queryClient.invalidateQueries({ queryKey: ["lcu", "matches", "championRecord"] });
      }),
    [queryClient],
  );
  return useQuery({
    queryKey,
    queryFn: async () => ChampionRecordSchema.parse(await championApi.record(championId, map)),
    enabled: connected,
  });
}
