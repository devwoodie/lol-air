import { ToggleRow } from "../../components/ToggleRow";
import { useSettings, useUpdateSettings } from "./useSettings";
import { useSettingsLocked } from "./useSettingsLock";

/** 룬/스펠 자동 적용. 홈 빠른 설정과 설정 화면이 같이 쓴다. */
export function RuneAutoApplyRow({ detailed = false }: { detailed?: boolean }) {
  const { data: settings } = useSettings();
  const { mutate: update } = useUpdateSettings();
  const locked = useSettingsLocked();
  return (
    <ToggleRow
      label="룬/스펠 자동 적용"
      description={
        detailed
          ? "챔피언을 확정하면 추천 1번의 룬과 스펠을 적용해요. 룬 페이지 칸이 가득 찼으면 지금 쓰는 페이지에 덮어써요"
          : undefined
      }
      compact={!detailed}
      checked={settings?.runeAutoApply.enabled ?? false}
      disabled={!settings || locked}
      onChange={(enabled) => update({ runeAutoApply: { enabled } })}
    />
  );
}
