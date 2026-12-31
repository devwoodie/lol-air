import { useEffect, useState, type ReactNode } from "react";

/** 사라질 때 애니메이션 시간 (styles.css --animate-bar-out 과 같다) */
export const BAR_EXIT_MS = 200;

export type StatusBarTone = "searching" | "found" | "result";

const TONE: Record<StatusBarTone, string> = {
  // 찾는 중: 글래시어 9%, 위로 빛 띠가 지나감
  searching: "bg-air-accent/9",
  // 잡힘: 조금 더 진하게 (나타날 때 한 번 빛나는 막은 아래)
  found: "bg-air-accent/16",
  // 수락·거절: 같은 틀
  result: "bg-air-accent/9",
};

/**
 * 값이 null 이 돼도 사라지는 애니메이션 동안(200ms) 마지막 값을 남긴다.
 * leaving 이 true 인 동안 화면은 사라지는 모양으로 그린다.
 */
export function useExitTransition<T>(value: T | null): { shown: T | null; leaving: boolean } {
  const [last, setLast] = useState<T | null>(value);
  if (value !== null && value !== last) setLast(value);
  useEffect(() => {
    if (value !== null || last === null) return;
    const timer = setTimeout(() => setLast(null), BAR_EXIT_MS);
    return () => clearTimeout(timer);
  }, [value, last]);
  return { shown: value ?? last, leaving: value === null && last !== null };
}

/** 홈 상단 한 줄 상태 바 (매칭 중·게임 잡힘·수락/거절): 높이 36px 둥근 바, 글래시어 바탕 */
export function StatusBar({
  tone,
  leaving = false,
  children,
}: {
  tone: StatusBarTone;
  leaving?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      data-tone={tone}
      className={`relative flex h-9 shrink-0 items-center gap-2.5 overflow-hidden rounded-lg px-3 text-xs ${TONE[tone]} ${
        leaving ? "animate-bar-out" : "animate-bar-in"
      } motion-reduce:animate-none`}
    >
      {tone === "searching" && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-2/5 animate-bar-shimmer bg-linear-to-r from-transparent via-air-accent/18 to-transparent motion-reduce:hidden"
        />
      )}
      {tone === "found" && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-bar-pulse bg-air-accent/20 opacity-0 motion-reduce:hidden"
        />
      )}
      <span className="relative flex min-w-0 flex-1 items-center gap-2.5">{children}</span>
    </div>
  );
}

/** "찾는 중" 점: 6px 글래시어 + 바깥으로 퍼지는 링 */
export function RadarDot() {
  return (
    <span aria-hidden="true" className="relative flex size-1.5 shrink-0">
      <span className="absolute inset-0 animate-radar-ping rounded-full bg-air-accent motion-reduce:hidden" />
      <span className="relative size-1.5 rounded-full bg-air-accent" />
    </span>
  );
}
