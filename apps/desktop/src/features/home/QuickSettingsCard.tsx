import { PlaceholderCard } from "../../components/PlaceholderCard";
import { ToggleRow } from "../../components/ToggleRow";

/** 빠른 설정 자리. 2·3단계에서 실제 설정과 연결한다. */
export function QuickSettingsCard() {
  return (
    <PlaceholderCard title="빠른 설정">
      <div className="flex flex-col">
        <ToggleRow label="자동 수락" disabled />
        <ToggleRow label="룬 자동 적용" disabled />
        <ToggleRow label="게임 잡힘 알림" disabled />
      </div>
    </PlaceholderCard>
  );
}
