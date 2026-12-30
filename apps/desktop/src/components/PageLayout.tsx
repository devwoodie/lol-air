import type { ReactNode } from "react";

/** 본문 화면 틀: 맨 위 작은 제목 + 내용. 여백 20px. */
export function PageLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col gap-4 p-5">
      <h1 className="text-sm font-semibold text-air-text">{title}</h1>
      {children}
    </div>
  );
}
