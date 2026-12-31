import { UpdateStatusSchema, type UpdateStatus } from "@lol-air/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { onUpdateChanged, updaterApi } from "../../lib/tauri";

const UPDATE_KEY = ["update"] as const;

/** 업데이트 상태. Rust 가 바뀔 때마다 updater://changed 로 알려 준다 */
export function useUpdateStatus() {
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onUpdateChanged((payload) => {
        const parsed = UpdateStatusSchema.safeParse(payload);
        if (parsed.success) queryClient.setQueryData<UpdateStatus>(UPDATE_KEY, parsed.data);
      }),
    [queryClient],
  );
  return useQuery({
    queryKey: UPDATE_KEY,
    queryFn: async () => UpdateStatusSchema.parse(await updaterApi.status()),
    staleTime: Infinity,
  });
}

export function useCheckUpdate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => UpdateStatusSchema.parse(await updaterApi.check()),
    onSuccess: (status) => queryClient.setQueryData(UPDATE_KEY, status),
  });
}

const isInGame = (error: unknown) =>
  typeof error === "object" && error !== null && "kind" in error && error.kind === "inGame";

/**
 * 설치 후 다시 시작. 게임 중이면 Rust 가 inGame 으로 막고, 화면이 한 번 더 묻는다
 * (그래도 누르면 force 로 진행). 성공하면 앱이 다시 켜지므로 따로 할 일이 없다.
 */
export function useInstallUpdate() {
  const [confirmInGame, setConfirmInGame] = useState(false);
  const mutation = useMutation({
    mutationFn: async (force: boolean) => {
      await updaterApi.install(force);
    },
    onError: (error) => setConfirmInGame(isInGame(error)),
  });
  return {
    install: () => mutation.mutate(false),
    installAnyway: () => mutation.mutate(true),
    confirmInGame,
    failed: mutation.isError && !confirmInGame,
    isPending: mutation.isPending,
  };
}
