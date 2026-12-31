import { AUTO_ACCEPT_DELAY_SEC } from "@lol-air/shared";
import { ToggleRow } from "../../components/ToggleRow";
import { useSettings, useUpdateSettings } from "./useSettings";

/** 자동 수락(3초 고정) · 게임 잡힘 알림. 홈 빠른 설정과 설정 화면이 같이 쓴다. */
export function MatchSettingsRows({ detailed = false }: { detailed?: boolean }) {
  const { data: settings } = useSettings();
  const { mutate: update } = useUpdateSettings();
  const loading = !settings;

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
        disabled={loading}
        onChange={(enabled) => update({ autoAccept: { enabled } })}
      />
      <ToggleRow
        label="게임 잡힘 알림"
        description={detailed ? "게임이 잡히면 소리와 데스크톱 알림" : undefined}
        checked={settings?.matchFoundNotify.enabled ?? false}
        disabled={loading}
        onChange={(enabled) => update({ matchFoundNotify: { enabled } })}
      />
    </>
  );
}
