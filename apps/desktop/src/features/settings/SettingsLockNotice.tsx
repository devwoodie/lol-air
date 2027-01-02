import { Lock } from "lucide-react";
import { useSettingsLocked } from "./useSettingsLock";

/** 큐를 돌리는 동안만 보이는 한 줄: 왜 스위치를 못 누르는지 */
export function SettingsLockNotice() {
  const locked = useSettingsLocked();
  return (
    <span role="status" className="flex items-center gap-1 text-[11px] text-air-muted">
      {locked && (
        <>
          <Lock className="size-3" aria-hidden />
          게임이 시작되면 바꿀 수 있어요
        </>
      )}
    </span>
  );
}
