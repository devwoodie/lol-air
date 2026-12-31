import type { QueueSearch } from "@lol-air/shared";

/** 초 → "2:31" (1시간 넘으면 "1:02:31") */
export function formatClock(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = String(sec % 60).padStart(2, "0");
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}

/** "매칭 중 2:31 · 예상 3:00" (예상 시간을 모르면 앞부분만) */
export function queueSearchText(search: NonNullable<QueueSearch>, nowMs: number): string {
  const elapsed = formatClock((nowMs - search.startedAt) / 1000);
  return search.estimatedSec === null
    ? `매칭 중 ${elapsed}`
    : `매칭 중 ${elapsed} · 예상 ${formatClock(search.estimatedSec)}`;
}

/** 바에 나눠 쓰는 값: 경과 "2:31", 예상 "예상 3:00"(모르면 null) */
export function queueSearchParts(
  search: NonNullable<QueueSearch>,
  nowMs: number,
): { elapsed: string; estimate: string | null } {
  return {
    elapsed: formatClock((nowMs - search.startedAt) / 1000),
    estimate: search.estimatedSec === null ? null : `예상 ${formatClock(search.estimatedSec)}`,
  };
}
