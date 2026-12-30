import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
}

/** 아직 없는 화면의 작은 빈 상태 (본문 가운데) */
export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 text-center">
      <div className="mb-1 flex size-9 items-center justify-center rounded-xl bg-air-surface">
        <Icon className="size-4 text-air-faint" strokeWidth={1.75} aria-hidden />
      </div>
      <p className="text-xs font-medium text-air-text">{title}</p>
      <p className="text-[11px] text-air-faint">준비 중이에요</p>
      {description && <p className="text-[11px] text-air-faint">{description}</p>}
    </div>
  );
}
