import { SettingsSchema, type Settings, type SettingsPatch } from "@lol-air/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { onSettingsChanged, settingsApi } from "../../lib/tauri";

export const SETTINGS_KEY = ["settings"] as const;

/** Rust 가 가진 설정. 바뀌면 settings://changed 로 갱신된다. */
export function useSettings() {
  return useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () => SettingsSchema.parse(await settingsApi.get()),
    staleTime: Infinity,
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: SettingsPatch) =>
      SettingsSchema.parse(await settingsApi.update(patch)),
    onSuccess: (settings) => queryClient.setQueryData<Settings>(SETTINGS_KEY, settings),
  });
}

/** 다른 화면(예: 설정 ↔ 홈)에서 바꾼 값도 따라가게 한다. 앱에서 한 번만 쓴다. */
export function useSettingsSync() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onSettingsChanged((payload) => {
        const parsed = SettingsSchema.safeParse(payload);
        if (parsed.success) queryClient.setQueryData<Settings>(SETTINGS_KEY, parsed.data);
      }),
    [queryClient],
  );
}
