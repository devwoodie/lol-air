import { shouldReturnHome } from "./returnHome";

describe("게임이 끝나면 홈으로", () => {
  it("게임 끝 단계가 처음 올 때, 선택 챔피언 화면일 때만", () => {
    expect(shouldReturnHome("InProgress", "EndOfGame", "champion")).toBe(true);
    expect(shouldReturnHome("InProgress", "PreEndOfGame", "champion")).toBe(true);
    expect(shouldReturnHome(null, "WaitingForStats", "champion")).toBe(true);
    expect(shouldReturnHome("InProgress", "EndOfGame", "search")).toBe(false);
    expect(shouldReturnHome("InProgress", "EndOfGame", "home")).toBe(false);
    // 게임 끝 단계끼리는 다시 옮기지 않는다
    expect(shouldReturnHome("PreEndOfGame", "EndOfGame", "champion")).toBe(false);
    expect(shouldReturnHome("InProgress", "None", "champion")).toBe(false);
  });
});
