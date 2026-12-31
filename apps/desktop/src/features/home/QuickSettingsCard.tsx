import { useId } from "react";
import { MatchSettingsRows } from "../settings/MatchSettingsRows";
import { RuneAutoApplyRow } from "../settings/RuneAutoApplyRow";

/** 홈 빠른 설정 */
export function QuickSettingsCard() {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col rounded-xl bg-air-surface p-3">
      <h2 id={titleId} className="text-[11px] text-air-muted">
        빠른 설정
      </h2>
      <div className="mt-1 flex flex-col">
        <MatchSettingsRows />
        <RuneAutoApplyRow />
      </div>
    </section>
  );
}
