import { AutostartStateSchema } from "@lol-air/shared";
import { CircleAlert } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ToggleRow } from "../../components/ToggleRow";
import { autostartApi } from "../../lib/tauri";

const AUTOSTART_KEY = ["autostart"] as const;

/**
 * 로그인 시 자동 실행. 상태의 주인은 OS 등록 상태라 켜고 끈 뒤 Rust 가 다시 읽은 값을 쓴다.
 * 실패하면 스위치는 그대로(OS 상태)이고 오류 한 줄. 개발 빌드는 개발용 실행 파일이 등록되지 않게 막는다.
 */
export function AutostartRow() {
  const queryClient = useQueryClient();
  const { data: state } = useQuery({
    queryKey: AUTOSTART_KEY,
    queryFn: async () => AutostartStateSchema.parse(await autostartApi.get()),
  });
  const { mutate, isPending, isError } = useMutation({
    mutationFn: async (enabled: boolean) =>
      AutostartStateSchema.parse(await autostartApi.set(enabled)),
    onSuccess: (next) => queryClient.setQueryData(AUTOSTART_KEY, next),
    // 실패해도 OS 상태를 다시 읽어 스위치를 맞춘다
    onError: () => void queryClient.invalidateQueries({ queryKey: AUTOSTART_KEY }),
  });
  const available = state?.available ?? false;

  return (
    <div>
      <ToggleRow
        label="컴퓨터를 켜면 LOL.AIR 자동 실행"
        description="켜 두면 롤을 켤 때마다 앱을 따로 열 필요가 없어요. 메뉴 막대(알림 영역)에서 조용히 시작해요."
        checked={state?.enabled ?? false}
        disabled={!available || isPending}
        onChange={(enabled) => mutate(enabled)}
      />
      {state && !available && (
        <p className="-mt-1 pb-2 text-[11px] text-air-faint">설치된 앱에서만 설정할 수 있어요</p>
      )}
      {isError && (
        <p className="-mt-1 flex items-center gap-1.5 pb-2 text-[11px] text-air-muted">
          <CircleAlert className="size-3 text-air-loss" aria-hidden />
          자동 실행 설정을 바꾸지 못했어요
        </p>
      )}
    </div>
  );
}
