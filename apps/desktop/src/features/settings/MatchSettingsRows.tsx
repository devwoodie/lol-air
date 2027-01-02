import { AUTO_ACCEPT_DELAY_SEC } from "@lol-air/shared";
import { Volume2 } from "lucide-react";
import { ToggleRow } from "../../components/ToggleRow";
import { playChime } from "../../lib/chime";
import { useSettings, useUpdateSettings } from "./useSettings";
import { useSettingsLocked } from "./useSettingsLock";

/** 자동 수락(3초 고정) · 게임 잡힘 알림. 홈 빠른 설정과 설정 화면이 같이 쓴다. */
export function MatchSettingsRows({ detailed = false }: { detailed?: boolean }) {
  const { data: settings } = useSettings();
  const { mutate: update } = useUpdateSettings();
  // 불러오기 전이나 큐를 돌리는 동안에는 못 바꾼다
  const locked = useSettingsLocked();
  const disabled = !settings || locked;

  return (
    <>
      <ToggleRow
        label="자동 수락"
        hint={`${AUTO_ACCEPT_DELAY_SEC}초 뒤`}
        description={
          detailed
            ? `게임이 잡히면 ${AUTO_ACCEPT_DELAY_SEC}초 뒤 자동으로 수락해요. 그 전에 직접 수락하거나 거절하면 그대로 둬요.`
            : undefined
        }
        checked={settings?.autoAccept.enabled ?? false}
        disabled={disabled}
        onChange={(enabled) => update({ autoAccept: { enabled } })}
      />
      <ToggleRow
        label="게임 잡힘 알림"
        description={detailed ? "데스크톱 알림과 효과음으로 알려요" : undefined}
        extra={
          detailed && (
            <button
              type="button"
              onClick={playChime}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-air-muted transition-colors hover:bg-air-surface-2 hover:text-air-text"
            >
              <Volume2 className="size-3" aria-hidden />
              들어 보기
            </button>
          )
        }
        checked={settings?.matchFoundNotify.enabled ?? false}
        disabled={disabled}
        onChange={(enabled) => update({ matchFoundNotify: { enabled } })}
      />
    </>
  );
}
