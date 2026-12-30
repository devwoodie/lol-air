import { describe, expect, it } from "vitest";
import { MatchDetailSchema, MatchListSchema } from "./matches";

const item = { id: 6655, name: "루덴의 메아리", iconUrl: null };

const summary = {
  gameId: 1,
  matchId: null,
  createdAt: 1_767_000_000_000,
  durationSec: 1690,
  queueId: 420,
  queueName: "솔로 랭크",
  result: "win",
  championId: 103,
  championName: "아리",
  championLevel: 16,
  spells: [{ id: 4, name: "점멸", iconUrl: null }],
  keystone: null,
  subStyle: null,
  kills: 9,
  deaths: 2,
  assists: 11,
  kda: "10.00",
  cs: 231,
  csPerMinute: 8.2,
  items: [item, null, null, null, null, null, null],
};

describe("전적 스키마", () => {
  it("목록 한 줄 (빈 아이템 칸은 null)", () => {
    expect(MatchListSchema.parse([summary])[0]?.items[1]).toBeNull();
  });

  it("모르는 결과는 거절", () => {
    expect(MatchListSchema.safeParse([{ ...summary, result: "draw" }]).success).toBe(false);
  });

  it("상세 (태그 없는 예전 이름)", () => {
    const detail = MatchDetailSchema.parse({
      gameId: 1,
      durationSec: 1800,
      queueName: "자유 랭크",
      maxDamage: 30000,
      teams: [
        {
          teamId: 100,
          result: "loss",
          players: [
            {
              name: "소환사",
              tag: null,
              me: true,
              championId: 103,
              championName: "아리",
              championLevel: 15,
              kills: 1,
              deaths: 1,
              assists: 1,
              kda: "2.00",
              damage: 12000,
              gold: 9000,
              cs: 150,
              visionScore: 20,
              items: [null],
            },
          ],
        },
      ],
    });
    expect(detail.teams[0]?.players[0]?.tag).toBeNull();
  });
});
