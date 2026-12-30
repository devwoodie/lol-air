import { useQuery } from "@tanstack/react-query";
import { useId, type ReactNode } from "react";
import { Disclaimer } from "../../components/Disclaimer";
import { PageLayout } from "../../components/PageLayout";
import { ToggleRow } from "../../components/ToggleRow";
import { appVersion } from "../../lib/tauri";

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-1">
      <h2 id={titleId} className="px-1 text-[11px] text-air-muted">
        {title}
      </h2>
      <div className="rounded-xl bg-air-surface px-3 py-1">{children}</div>
    </section>
  );
}

function AppVersion() {
  const { data } = useQuery({
    queryKey: ["app", "version"],
    queryFn: appVersion,
    staleTime: Infinity,
  });
  return <span className="text-xs text-air-muted">{data ?? "—"}</span>;
}

export function SettingsPage() {
  return (
    <PageLayout title="설정">
      <div className="flex max-w-xl flex-col gap-5">
        <SettingsSection title="기능">
          <ToggleRow label="자동 수락" description="매칭이 잡히면 자동으로 수락" disabled />
          <ToggleRow label="룬 자동 적용" description="챔피언을 고르면 추천 룬 적용" disabled />
          <ToggleRow label="스펠 자동 적용" description="챔피언별 스펠 프리셋 적용" disabled />
          <ToggleRow label="알림" description="게임이 잡히면 소리와 알림" disabled />
        </SettingsSection>
        <SettingsSection title="정보">
          <div className="flex items-center justify-between py-2">
            <span className="text-xs text-air-text">버전</span>
            <AppVersion />
          </div>
          <div className="py-2">
            <Disclaimer />
          </div>
        </SettingsSection>
      </div>
    </PageLayout>
  );
}
