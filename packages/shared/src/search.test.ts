import { describe, expect, it } from "vitest";
import arenaFixture from "../fixtures/search-match-arena.json" with { type: "json" };
import swiftplayFixture from "../fixtures/search-match-swiftplay.json" with { type: "json" };
import {
  MatchIdSchema,
  PuuidSchema,
  SearchMatchSchema,
  compactMatchV5,
  leagueEntriesToRanks,
} from "./search";

function participant(index: number, overrides: Record<string, unknown> = {}) {
  return {
    puuid: `puuid-${index}-${"x".repeat(30)}`,
    riotIdGameName: `플레이어${index}`,
    riotIdTagline: "KR1",
    teamId: index < 5 ? 100 : 200,
    win: index < 5,
    championId: 103,
    champLevel: 16,
    summoner1Id: 4,
    summoner2Id: 14,
    perks: {
      styles: [
        { style: 8100, selections: [{ perk: 8112 }, { perk: 8126 }] },
        { style: 8200, selections: [{ perk: 8226 }] },
      ],
    },
    item0: 6655,
    item1: 0,
    item2: 3020,
    item3: 0,
    item4: 0,
    item5: 0,
    item6: 3340,
    kills: 9,
    deaths: 2,
    assists: 11,
    totalMinionsKilled: 211,
    neutralMinionsKilled: 20,
    goldEarned: 12000,
    totalDamageDealtToChampions: 30000,
    visionScore: 25,
    gameEndedInEarlySurrender: false,
    // 쓰지 않는 필드는 버린다
    challenges: { huge: "object" },
    ...overrides,
  };
}

const MATCH_V5 = {
  metadata: { matchId: "KR_7412000000", participants: [] },
  info: {
    gameCreation: 1_767_000_000_000,
    gameStartTimestamp: 1_767_000_030_000,
    gameEndTimestamp: 1_767_001_720_000,
    gameDuration: 1690,
    queueId: 420,
    participants: Array.from({ length: 10 }, (_, index) => participant(index)),
    teams: [
      { teamId: 100, win: true, bans: [] },
      { teamId: 200, win: false, bans: [] },
    ],
  },
};

describe("match-v5 → 검색 경기", () => {
  it("필요한 필드만 남긴다", () => {
    const match = compactMatchV5(MATCH_V5);
    expect(match).not.toBeNull();
    expect(SearchMatchSchema.parse(match)).toEqual(match);
    expect(match).toMatchObject({
      matchId: "KR_7412000000",
      startedAt: 1_767_000_030_000,
      durationSec: 1690,
      queueId: 420,
      teams: [
        { teamId: 100, win: true },
        { teamId: 200, win: false },
      ],
    });
    const first = match?.participants[0];
    expect(first).toEqual({
      puuid: `puuid-0-${"x".repeat(30)}`,
      gameName: "플레이어0",
      tagLine: "KR1",
      teamId: 100,
      win: true,
      remake: false,
      championId: 103,
      champLevel: 16,
      spell1Id: 4,
      spell2Id: 14,
      keystoneId: 8112,
      subStyleId: 8200,
      items: [6655, 0, 3020, 0, 0, 0, 3340],
      kills: 9,
      deaths: 2,
      assists: 11,
      cs: 231,
      gold: 12000,
      damage: 30000,
      visionScore: 25,
    });
    expect(JSON.stringify(match)).not.toContain("challenges");
  });

  it("빠진 필드는 기본값, 시작 시각이 없으면 gameCreation", () => {
    const sparse = {
      metadata: { matchId: "KR_1" },
      info: {
        gameCreation: 5,
        gameDuration: 100,
        queueId: 450,
        participants: [{ puuid: "p".repeat(30), championId: 1 }],
      },
    };
    const match = compactMatchV5(sparse);
    expect(match?.startedAt).toBe(5);
    expect(match?.participants[0]).toMatchObject({
      gameName: "",
      tagLine: "",
      keystoneId: 0,
      subStyleId: 0,
      items: [0, 0, 0, 0, 0, 0, 0],
      cs: 0,
      remake: false,
    });
    expect(match?.teams).toEqual([]);
  });

  it("모양이 다르면 null", () => {
    expect(compactMatchV5({ new: "shape" })).toBeNull();
    expect(compactMatchV5(null)).toBeNull();
  });
});

describe("league-v4 → 랭크", () => {
  it("솔로·자유만, 그 밖 큐는 무시", () => {
    expect(
      leagueEntriesToRanks([
        {
          queueType: "RANKED_SOLO_5x5",
          tier: "EMERALD",
          rank: "II",
          leaguePoints: 54,
          wins: 120,
          losses: 98,
        },
        { queueType: "RANKED_TFT", tier: "GOLD", rank: "I", leaguePoints: 1, wins: 1, losses: 1 },
      ]),
    ).toEqual({
      solo: { tier: "EMERALD", division: "II", leaguePoints: 54, wins: 120, losses: 98 },
      flex: null,
    });
    expect(leagueEntriesToRanks("bad")).toEqual({ solo: null, flex: null });
  });
});

describe("검색 입력 형식", () => {
  it("matchId 와 puuid", () => {
    expect(MatchIdSchema.safeParse("KR_7412000000").success).toBe(true);
    expect(MatchIdSchema.safeParse("../etc").success).toBe(false);
    expect(MatchIdSchema.safeParse("KR_12a").success).toBe(false);
    expect(PuuidSchema.safeParse("a".repeat(78)).success).toBe(true);
    expect(PuuidSchema.safeParse("a/b").success).toBe(false);
    expect(PuuidSchema.safeParse("short").success).toBe(false);
  });
});

describe("실제 응답 픽스처 (puuid·이름·matchId 는 가짜로 바꿈)", () => {
  it.each([
    ["빠른 대전", swiftplayFixture],
    ["아레나", arenaFixture],
  ])("%s 는 검색 경기 모양", (_, raw) => {
    const match = SearchMatchSchema.parse(raw);
    expect(match.participants.every((p) => p.items.length === 7)).toBe(true);
  });

  it("빠른 대전(480)·큰 아이템 id, 아레나 18명", () => {
    const swiftplay = SearchMatchSchema.parse(swiftplayFixture);
    expect(swiftplay.queueId).toBe(480);
    expect(Math.max(...swiftplay.participants.flatMap((p) => p.items))).toBeGreaterThan(300_000);
    expect(SearchMatchSchema.parse(arenaFixture).participants).toHaveLength(18);
  });
});
