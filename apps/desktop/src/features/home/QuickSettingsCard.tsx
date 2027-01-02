import { Zap } from "lucide-react";
import { useId } from "react";
import { MatchSettingsRows } from "../settings/MatchSettingsRows";
import { RuneAutoApplyRow } from "../settings/RuneAutoApplyRow";
import { SettingsLockNotice } from "../settings/SettingsLockNotice";

/** 홈 빠른 설정 */
export function QuickSettingsCard() {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col rounded-xl bg-air-surface p-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id={titleId} className="flex items-center gap-1 text-[11px] text-air-muted">
          <Zap className="size-3 text-air-accent" strokeWidth={2} aria-hidden />
          빠른 설정
        </h2>
        <SettingsLockNotice />
      </div>
      <div className="mt-1 flex flex-col">
        <MatchSettingsRows />
        <RuneAutoApplyRow />
      </div>
    </section>
  );
}
