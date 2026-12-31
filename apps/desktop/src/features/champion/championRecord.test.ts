import { championRecordLabel } from "./championRecord";

describe("내 챔피언 기록 문구", () => {
  it("판수·승패·KDA, 기록이 없으면 안내", () => {
    expect(championRecordLabel({ games: 5, wins: 3, losses: 2, kda: "3.2" })).toBe(
      "최근 5판 3승 2패 · KDA 3.2",
    );
    expect(championRecordLabel({ games: 1, wins: 1, losses: 0, kda: "Perfect" })).toBe(
      "최근 1판 1승 0패 · KDA Perfect",
    );
    expect(championRecordLabel({ games: 0, wins: 0, losses: 0, kda: null })).toBe(
      "최근 기록이 없어요",
    );
  });
});
