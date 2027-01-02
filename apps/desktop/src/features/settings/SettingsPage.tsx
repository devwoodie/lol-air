import { Settings } from "lucide-react";
import { useId, type ReactNode } from "react";
import { PageLayout } from "../../components/PageLayout";
import { UpdateVersionRow } from "../update/UpdateVersionRow";
import { AutostartRow } from "./AutostartRow";
import { GameVersionRow } from "./GameVersionRow";
import { LegalNotice } from "./LegalNotice";
import { MatchSettingsRows } from "./MatchSettingsRows";
import { ReleaseNotesRow } from "./ReleaseNotesRow";
import { RuneAutoApplyRow } from "./RuneAutoApplyRow";
import { SettingsLockNotice } from "./SettingsLockNotice";
import { FlashKeyRow } from "./FlashKeyRow";
import { LpChangeNotifyRow } from "./LpChangeNotifyRow";

function SettingsSection({
  title,
  notice,
  children,
}: {
  title: string;
  /** 제목 오른쪽 작은 안내 */
  notice?: ReactNode;
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 id={titleId} className="text-[11px] text-air-muted">
          {title}
        </h2>
        {notice}
      </div>
      <div className="rounded-xl bg-air-surface px-3 py-1">{children}</div>
    </section>
  );
}

export function SettingsPage() {
  return (
    <PageLayout title="설정" width="narrow" icon={Settings}>
      <div className="flex flex-col gap-5">
        <SettingsSection title="기능" notice={<SettingsLockNotice />}>
          <MatchSettingsRows detailed />
          <RuneAutoApplyRow detailed />
          <FlashKeyRow />
          <LpChangeNotifyRow detailed />
        </SettingsSection>
        <SettingsSection title="일반">
          <AutostartRow />
        </SettingsSection>
        <SettingsSection title="정보">
          <UpdateVersionRow />
          <GameVersionRow />
          <ReleaseNotesRow />
          <LegalNotice />
        </SettingsSection>
      </div>
    </PageLayout>
  );
}
