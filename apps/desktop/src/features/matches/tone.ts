import type { MatchResult } from "@lol-air/shared";

/** 승패 색: 줄 바탕 + 왼쪽 3px 띠, 결과 글자 */
export const RESULT_TONE: Record<MatchResult, { row: string; text: string }> = {
  win: { row: "bg-air-win-bg border-air-win", text: "text-air-win" },
  loss: { row: "bg-air-loss-bg border-air-loss", text: "text-air-loss" },
  remake: { row: "bg-air-surface-2/50 border-air-faint", text: "text-air-muted" },
};
