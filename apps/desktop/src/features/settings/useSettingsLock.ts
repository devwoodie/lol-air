import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { onSettingsLock, settingsApi } from "../../lib/tauri";

const SETTINGS_LOCK_KEY = ["settings-lock"] as const;

/** 큐를 돌리기 시작해 게임이 시작될 때까지 true. 모르면 바꿀 수 있게 둔다 */
export function useSettingsLocked(): boolean {
  const { data } = useQuery({
    queryKey: SETTINGS_LOCK_KEY,
    queryFn: async () => (await settingsApi.locked()) === true,
    staleTime: Infinity,
  });
  return data ?? false;
}

/** settings://lock 을 따라간다. 앱에서 한 번만 쓴다. */
export function useSettingsLockSync() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onSettingsLock((payload) => {
        // 처음 값을 받는 중이면 취소해, 늦게 온 옛 값이 덮지 않게 한다
        void queryClient.cancelQueries({ queryKey: SETTINGS_LOCK_KEY });
        queryClient.setQueryData<boolean>(SETTINGS_LOCK_KEY, payload === true);
      }),
    [queryClient],
  );
}
