import { formatDuration, relativeTime } from "./time";

const NOW = Date.UTC(2026, 11, 30, 12, 0, 0);
const MINUTE = 60_000;

describe("상대 시간", () => {
  it.each([
    [30_000, "방금 전"],
    [5 * MINUTE, "5분 전"],
    [3 * 60 * MINUTE, "3시간 전"],
    [2 * 24 * 60 * MINUTE, "2일 전"],
    [45 * 24 * 60 * MINUTE, "1개월 전"],
    [-MINUTE, "방금 전"],
  ])("%d ms 전 → %s", (ago, label) => {
    expect(relativeTime(NOW - ago, NOW)).toBe(label);
  });
});

describe("게임 시간", () => {
  it.each([
    [1690, "28:10"],
    [65, "1:05"],
    [0, "0:00"],
    [3725, "62:05"],
  ])("%d초 → %s", (seconds, label) => {
    expect(formatDuration(seconds)).toBe(label);
  });
});
