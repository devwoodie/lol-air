const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;

/** "방금 전", "5분 전", "3시간 전", "2일 전", "1개월 전" */
export function relativeTime(at: number, now: number = Date.now()): string {
  const ago = now - at;
  if (ago < MINUTE) return "방금 전";
  if (ago < HOUR) return `${Math.floor(ago / MINUTE)}분 전`;
  if (ago < DAY) return `${Math.floor(ago / HOUR)}시간 전`;
  if (ago < MONTH) return `${Math.floor(ago / DAY)}일 전`;
  return `${Math.floor(ago / MONTH)}개월 전`;
}

/** 게임 시간 "28:10" (분은 60을 넘어도 그대로) */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}
