import type { ReactNode } from "react";

interface PageLayoutProps {
  title: string;
  /** narrow: 제목과 내용을 가운데 좁은 칸(max-w-xl)에 함께 둔다 (설정 화면) */
  width?: "full" | "narrow";
  children: ReactNode;
}

/** 본문 화면 틀: 맨 위 작은 제목 + 내용. 여백 20px. */
export function PageLayout({ title, width = "full", children }: PageLayoutProps) {
  const column = width === "narrow" ? "mx-auto w-full max-w-xl" : "";
  return (
    <div className="flex min-h-full flex-col p-5">
      <div className={`flex flex-1 flex-col gap-4 ${column}`}>
        <h1 className="text-sm font-semibold text-air-text">{title}</h1>
        {children}
      </div>
    </div>
  );
}
