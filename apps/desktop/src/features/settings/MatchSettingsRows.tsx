import { AUTO_ACCEPT_DELAY_SEC } from "@lol-air/shared";
import { ToggleRow } from "../../components/ToggleRow";
import { MatchFoundSoundRow } from "./MatchFoundSoundRow";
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
        compact={!detailed}
        checked={settings?.autoAccept.enabled ?? false}
        disabled={disabled}
        onChange={(enabled) => update({ autoAccept: { enabled } })}
      />
      <ToggleRow
        label="게임 잡힘 알림"
        description={detailed ? "데스크톱 알림과 효과음으로 알려요" : undefined}
        compact={!detailed}
        checked={settings?.matchFoundNotify.enabled ?? false}
        disabled={disabled}
        onChange={(enabled) => update({ matchFoundNotify: { enabled } })}
      />
      {detailed && <MatchFoundSoundRow />}
    </>
  );
}
