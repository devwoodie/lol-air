import { ToggleRow } from "../../components/ToggleRow";
import { useSettings, useUpdateSettings } from "./useSettings";

/** LP 변화 알림 (설정 → 기능). 트레이 메뉴에는 넣지 않는다 */
export function LpChangeNotifyRow() {
  const { data: settings } = useSettings();
  const { mutate: update } = useUpdateSettings();
  return (
    <ToggleRow
      label="LP 변화 알림"
      description="솔로·자유 랭크 게임이 끝나면 LP 변화와 승급·강등을 데스크톱 알림으로 알려요"
      checked={settings?.lpChangeNotify.enabled ?? false}
      disabled={!settings}
      onChange={(enabled) => update({ lpChangeNotify: { enabled } })}
    />
  );
}
