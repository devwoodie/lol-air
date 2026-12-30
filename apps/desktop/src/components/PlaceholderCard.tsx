import { useId, type ReactNode } from "react";

/** 아직 없는 기능 자리 카드: 작은 제목 + 흐린 내용 + "준비 중이에요" */
export function PlaceholderCard({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className={`flex flex-col rounded-xl bg-air-surface p-3 ${className}`}
    >
      <h2 id={titleId} className="text-[11px] text-air-muted">
        {title}
      </h2>
      <div className="mt-2 flex-1">{children}</div>
      <p className="mt-2 text-xs text-air-faint">준비 중이에요</p>
    </section>
  );
}

/** 움직이지 않는 흐린 줄 (자리 표시용) */
export function GhostLine({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`h-2.5 rounded bg-air-surface-2 ${className}`} />;
}
