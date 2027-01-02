import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface PageLayoutProps {
  title: string;
  /** narrow: 제목과 내용을 가운데 좁은 칸(max-w-xl)에 함께 둔다 (설정 화면) */
  width?: "full" | "narrow";
  /** 제목 앞 작은 아이콘 (왼쪽 메뉴와 같은 것, 대표 색) */
  icon?: LucideIcon;
  /** 제목 줄 오른쪽 작은 버튼 자리 */
  actions?: ReactNode;
  children: ReactNode;
}

/** 본문 화면 틀: 맨 위 작은 제목 + 내용. 여백 16px. */
export function PageLayout({
  title,
  width = "full",
  icon: Icon,
  actions,
  children,
}: PageLayoutProps) {
  const column = width === "narrow" ? "mx-auto w-full max-w-xl" : "";
  const heading = (
    <h1 className="flex items-center gap-1.5 text-sm font-semibold text-air-text">
      {Icon && <Icon className="size-3.5 text-air-accent" strokeWidth={2} aria-hidden />}
      {title}
    </h1>
  );
  return (
    <div className="flex min-h-full flex-col p-4">
      <div className={`flex flex-1 flex-col gap-4 ${column}`}>
        {actions ? (
          <div className="flex items-center justify-between gap-2">
            {heading}
            {actions}
          </div>
        ) : (
          heading
        )}
        {children}
      </div>
    </div>
  );
}
