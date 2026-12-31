import { ChampSelectViewSchema, type ChampSelectView } from "@lol-air/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { onChampSelectChanged, runesApi } from "../../lib/tauri";
import { useConnectionStore } from "../connection/store";

/** ["lcu", ...] 아래라 연결이 끊기면 함께 지워진다 */
const CHAMP_SELECT_KEY = ["lcu", "champselect"] as const;

/** 지금 챔피언 선택·추천 룬. Rust 가 champselect://changed 로 갱신한다. */
export function useChampSelect() {
  const connected = useConnectionStore((state) => state.status === "connected");
  return useQuery({
    queryKey: CHAMP_SELECT_KEY,
    queryFn: async () => ChampSelectViewSchema.parse(await runesApi.champSelect()),
    enabled: connected,
    staleTime: Infinity,
  });
}

/** 결과(적용됨·오류)는 champselect://changed 로 다시 온다 */
export function useApplyRunes() {
  return useMutation({
    mutationFn: (index: number) => runesApi.apply(index),
  });
}

/** 앱에서 한 번만 쓴다(다른 화면에 있어도 받도록) */
export function useChampSelectSync() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onChampSelectChanged((payload) => {
        const parsed = ChampSelectViewSchema.safeParse(payload);
        if (parsed.success) {
          queryClient.setQueryData<ChampSelectView>(CHAMP_SELECT_KEY, parsed.data);
        }
      }),
    [queryClient],
  );
}
