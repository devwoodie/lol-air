import { useId } from "react";
import { ToggleRow } from "../../components/ToggleRow";
import { MatchSettingsRows } from "../settings/MatchSettingsRows";

/** 홈 빠른 설정. 룬 자동 적용은 3단계에서 연결한다. */
export function QuickSettingsCard() {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col rounded-xl bg-air-surface p-3">
      <h2 id={titleId} className="text-[11px] text-air-muted">
        빠른 설정
      </h2>
      <div className="mt-1 flex flex-col">
        <MatchSettingsRows />
        <ToggleRow label="룬 자동 적용" description="준비 중이에요" disabled />
      </div>
    </section>
  );
}
