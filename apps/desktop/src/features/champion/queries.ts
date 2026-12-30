import { ChampionDetailsSchema, ItemBuildSchema } from "@lol-air/shared";
import { useQuery } from "@tanstack/react-query";
import { championApi } from "../../lib/tauri";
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

/** Riot 게임 속 추천 아이템. 챔피언·포지션별로 한 번 */
export function useItemBuild(championId: number, position: string | null) {
  const connected = useConnectionStore((state) => state.status === "connected");
  return useQuery({
    queryKey: ["lcu", "champion", championId, "items", position],
    queryFn: async () => ItemBuildSchema.parse(await championApi.itemBuild(championId, position)),
    enabled: connected,
    staleTime: Infinity,
  });
}
