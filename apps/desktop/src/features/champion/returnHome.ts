import type { Page } from "../navigation/store";

/** 게임이 끝났다고 보는 단계 (처음 오는 것 하나에 반응) */
const AFTER_GAME = new Set(["WaitingForStats", "PreEndOfGame", "EndOfGame"]);

/**
 * 게임이 끝나는 순간(게임 끝 단계가 처음 올 때) 선택 챔피언 화면을 보고 있으면 홈으로.
 * 다른 메뉴를 보고 있으면 그대로 두고, 게임 끝 단계끼리 바뀔 때는 다시 옮기지 않는다(한 판에 한 번).
 */
export function shouldReturnHome(previous: string | null, next: string, page: Page): boolean {
  return AFTER_GAME.has(next) && !AFTER_GAME.has(previous ?? "") && page === "champion";
}
