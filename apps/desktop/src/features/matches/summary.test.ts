import { match } from "./fixtures";
import { isGoodKda, kdaTone, summarize } from "./summary";

describe("최근 전적 요약", () => {
  it("다시하기는 승패·승률에서 뺀다", () => {
    const summary = summarize([
      match({ gameId: 1, result: "win" }),
      match({ gameId: 2, result: "loss" }),
      match({ gameId: 3, result: "win" }),
      match({ gameId: 4, result: "remake" }),
    ]);
    expect(summary).toMatchObject({ wins: 2, losses: 1, winRate: 67 });
  });

  it("많이 한 챔피언 3명 (판수, 같으면 승률), 판수·승률", () => {
    const summary = summarize([
      match({ gameId: 1, championId: 103, result: "win" }),
      match({ gameId: 2, championId: 103, result: "loss" }),
      match({ gameId: 3, championId: 134, championName: "신드라", result: "win" }),
      match({ gameId: 4, championId: 134, championName: "신드라", result: "win" }),
      match({ gameId: 5, championId: 1, championName: "애니", result: "loss" }),
      match({ gameId: 6, championId: 7, championName: "르블랑", result: "win" }),
    ]);
    expect(summary?.champions).toEqual([
      { championId: 134, championName: "신드라", games: 2, winRate: 100 },
      { championId: 103, championName: "아리", games: 2, winRate: 50 },
      { championId: 7, championName: "르블랑", games: 1, winRate: 100 },
    ]);
  });

  it("KDA 평균은 (킬+어시)/데스 합, 데스가 없으면 Perfect", () => {
    expect(
      summarize([
        match({ kills: 9, deaths: 2, assists: 11 }),
        match({ gameId: 2, kills: 1, deaths: 3, assists: 1 }),
      ])?.kda,
    ).toBe("4.40");
    expect(summarize([match({ deaths: 0 })])?.kda).toBe("Perfect");
  });

  it("다시하기만 있으면 승률 0, 경기가 없으면 null", () => {
    expect(summarize([match({ result: "remake" })])).toMatchObject({
      wins: 0,
      losses: 0,
      winRate: 0,
    });
    expect(summarize([])).toBeNull();
  });
});

describe("잘한 판 KDA 표시", () => {
  it("3.0 이상·Perfect 만 대표 색", () => {
    expect(isGoodKda("3.00")).toBe(true);
    expect(isGoodKda("10.00")).toBe(true);
    expect(isGoodKda("Perfect")).toBe(true);
    expect(isGoodKda("2.99")).toBe(false);
    expect(isGoodKda("abc")).toBe(false);
    expect(kdaTone("4.50")).toBe("text-air-accent");
    expect(kdaTone("1.00")).toBe("");
  });
});
