import { describe, expect, it } from "vitest";
import { ConnectionStatusSchema, LcuEventSchema, RankedStatsSchema, SummonerSchema } from "./lcu";

describe("LCU 스키마", () => {
  it("연결 상태 세 가지만 받는다", () => {
    expect(ConnectionStatusSchema.parse("connected")).toBe("connected");
    expect(ConnectionStatusSchema.safeParse("connecting").success).toBe(false);
  });

  it("소환사 응답을 검증한다", () => {
    const summoner = {
      gameName: "Hide on bush",
      tagLine: "KR1",
      profileIconId: 6,
      summonerLevel: 712,
      puuid: "p",
    };
    expect(SummonerSchema.parse(summoner)).toEqual(summoner);
    expect(SummonerSchema.safeParse({ ...summoner, summonerLevel: "712" }).success).toBe(false);
  });

  it("배치 전(tier null)과 큐 없음(null)을 받는다", () => {
    const ranked = {
      solo: { tier: null, division: null, leaguePoints: 0, wins: 0, losses: 0 },
      flex: null,
    };
    expect(RankedStatsSchema.parse(ranked)).toEqual(ranked);
  });

  it("LCU 이벤트는 data 를 그대로 둔다", () => {
    const event = { uri: "/lol-summoner/v1/current-summoner", eventType: "Update", data: { a: 1 } };
    expect(LcuEventSchema.parse(event)).toEqual(event);
  });
});
