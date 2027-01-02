import { ToggleRow } from "../../components/ToggleRow";
import { useSettings, useUpdateSettings } from "./useSettings";

/** 룬 자동 적용. 홈 빠른 설정과 설정 화면이 같이 쓴다. */
export function RuneAutoApplyRow({ detailed = false }: { detailed?: boolean }) {
  const { data: settings } = useSettings();
  const { mutate: update } = useUpdateSettings();
  return (
    <ToggleRow
      label="룬 자동 적용"
      description={
        detailed
          ? "챔피언을 확정하면 추천 1번을 LOL.AIR 페이지에 적용해요. 룬 페이지 칸이 가득 찼으면 지금 쓰는 페이지에 덮어써요"
          : undefined
      }
      checked={settings?.runeAutoApply.enabled ?? false}
      disabled={!settings}
      onChange={(enabled) => update({ runeAutoApply: { enabled } })}
    />
  );
}
