import type { MatchSummary } from "@lol-air/shared";

export interface ChampionStat {
  championId: number;
  championName: string;
  games: number;
  winRate: number;
}

export interface MatchesSummary {
  games: number;
  wins: number;
  losses: number;
  /** 다시하기를 뺀 승률 (반올림 %) */
  winRate: number;
  /** 많이 한 챔피언 3명 (판수, 같으면 승률 순) */
  champions: ChampionStat[];
  /** (킬+어시)/데스 합. 데스가 없으면 "Perfect" */
  kda: string;
}

const TOP_CHAMPIONS = 3;

function percent(wins: number, games: number): number {
  return games === 0 ? 0 : Math.round((wins / games) * 100);
}

function championStats(matches: MatchSummary[]): ChampionStat[] {
  const byChampion = new Map<number, { name: string; games: number; wins: number }>();
  for (const m of matches) {
    const previous = byChampion.get(m.championId) ?? { name: m.championName, games: 0, wins: 0 };
    byChampion.set(m.championId, {
      ...previous,
      games: previous.games + 1,
      wins: previous.wins + (m.result === "win" ? 1 : 0),
    });
  }
  return [...byChampion.entries()]
    .map(([championId, stat]) => ({
      championId,
      championName: stat.name,
      games: stat.games,
      winRate: percent(stat.wins, stat.games),
    }))
    .sort((a, b) => b.games - a.games || b.winRate - a.winRate)
    .slice(0, TOP_CHAMPIONS);
}

/** 최근 전적 위 요약 줄. 경기가 없으면 null */
export function summarize(matches: MatchSummary[]): MatchesSummary | null {
  if (matches.length === 0) return null;
  const played = matches.filter((m) => m.result !== "remake");
  const wins = played.filter((m) => m.result === "win").length;
  const takedowns = played.reduce((sum, m) => sum + m.kills + m.assists, 0);
  const deaths = played.reduce((sum, m) => sum + m.deaths, 0);
  return {
    games: matches.length,
    wins,
    losses: played.length - wins,
    winRate: percent(wins, played.length),
    champions: championStats(played),
    kda: deaths === 0 ? "Perfect" : (takedowns / deaths).toFixed(2),
  };
}

/** 잘한 판(KDA 3.0 이상·Perfect)만 대표 색. 승패 색과 겹치지 않게 숫자에만 쓴다 */
export const GOOD_KDA = 3;

export function isGoodKda(kda: string): boolean {
  if (kda === "Perfect") return true;
  const ratio = Number.parseFloat(kda);
  return Number.isFinite(ratio) && ratio >= GOOD_KDA;
}

/** 대표 색 글자 클래스, 아니면 빈 문자열 */
export function kdaTone(kda: string): string {
  return isGoodKda(kda) ? "text-air-accent" : "";
}
