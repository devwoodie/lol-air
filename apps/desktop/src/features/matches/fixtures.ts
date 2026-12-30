import type { MatchDetail, MatchSummary } from "@lol-air/shared";

/** 테스트용 경기. 기본은 아리 솔로 랭크 승리 */
export function match(overrides: Partial<MatchSummary> = {}): MatchSummary {
  return {
    gameId: 1,
    matchId: null,
    createdAt: Date.UTC(2026, 11, 30, 9, 0, 0),
    durationSec: 1690,
    queueId: 420,
    queueName: "솔로 랭크",
    result: "win",
    championId: 103,
    championName: "아리",
    championLevel: 16,
    spells: [
      { id: 4, name: "점멸", iconUrl: null },
      { id: 14, name: "점화", iconUrl: null },
    ],
    keystone: { id: 8112, name: "감전", iconUrl: null },
    subStyle: { id: 8200, name: "마법", iconUrl: null },
    kills: 9,
    deaths: 2,
    assists: 11,
    kda: "10.00",
    cs: 231,
    csPerMinute: 8.2,
    items: [
      { id: 6655, name: "루덴의 메아리", iconUrl: null },
      { id: 3020, name: "마법사의 신발", iconUrl: null },
      null,
      null,
      null,
      null,
      { id: 3340, name: "투명 와드", iconUrl: null },
    ],
    ...overrides,
  };
}

function player(index: number, me = false) {
  return {
    name: me ? "Hide on bush" : `플레이어${index}`,
    tag: index % 2 === 0 ? "KR1" : null,
    me,
    championId: 100 + index,
    championName: me ? "아리" : `챔피언${index}`,
    championLevel: 15,
    kills: index,
    deaths: 1,
    assists: 2,
    kda: `${index + 2}.00`,
    damage: index * 3000,
    gold: 9000 + index,
    cs: 150 + index,
    visionScore: 20 + index,
    items: [{ id: 6655, name: "루덴의 메아리", iconUrl: null }, null, null, null, null, null, null],
  };
}

export const DETAIL: MatchDetail = {
  gameId: 1,
  durationSec: 1690,
  queueName: "솔로 랭크",
  maxDamage: 30000,
  teams: [
    {
      teamId: 100,
      result: "win",
      players: [player(0, true), player(1), player(2), player(3), player(4)],
    },
    {
      teamId: 200,
      result: "loss",
      players: [player(5), player(6), player(7), player(8), player(10)],
    },
  ],
};
