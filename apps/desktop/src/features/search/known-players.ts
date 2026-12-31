import type { PlayerRow } from "@lol-air/shared";
import { create } from "zustand";

/**
 * 추천에 쓰는 "아는 소환사". Riot API 에는 이름 일부로 찾는 기능이 없어서,
 * 앱 안에서 이미 본 이름(최근 검색 · 내 전적 상세의 같이 한 사람 · 검색 결과 상세에서 본 사람)으로 추천한다.
 * 이 PC 의 이 앱에만 저장한다(편의 기능, 저장이 막혀도 동작).
 */
export type KnownSource = "recent" | "played" | "seen";

export interface KnownPlayer {
  /** `이름#태그` */
  riotId: string;
  source: KnownSource;
  championId: number | null;
  profileIconId: number | null;
  /** 마지막으로 본 시각 (ms) */
  at: number;
}

export const SOURCE_LABEL: Record<KnownSource, string> = {
  recent: "최근 검색",
  played: "같이 한 게임",
  seen: "검색한 전적",
};

const KEY = "lol-air:known-players";
const MAX_PLAYERS = 200;
const MAX_SUGGESTIONS = 6;
/** 같은 사람이면 이 순서로 출처를 남긴다 (직접 검색한 사람이 가장 알아보기 쉽다) */
const SOURCE_RANK: Record<KnownSource, number> = { recent: 0, played: 1, seen: 2 };

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, "");

/** 같은 사람(대소문자·공백 무시)은 하나로, 최근 시각, 200명까지 오래된 것부터 지움 */
export function mergePlayers(current: KnownPlayer[], incoming: KnownPlayer[]): KnownPlayer[] {
  const byId = new Map<string, KnownPlayer>();
  for (const player of [...current, ...incoming]) {
    const key = normalize(player.riotId);
    const previous = byId.get(key);
    if (!previous) {
      byId.set(key, player);
      continue;
    }
    const newer = player.at >= previous.at ? player : previous;
    byId.set(key, {
      ...newer,
      source:
        SOURCE_RANK[player.source] < SOURCE_RANK[previous.source] ? player.source : previous.source,
      championId: newer.championId ?? previous.championId,
      profileIconId: newer.profileIconId ?? previous.profileIconId,
    });
  }
  return [...byId.values()].sort((a, b) => b.at - a.at).slice(0, MAX_PLAYERS);
}

/** 입력이 이름#태그에 (대소문자·공백 무시) 포함되는 사람 최대 6명, 최근 순 */
export function suggest(players: KnownPlayer[], query: string): KnownPlayer[] {
  const needle = normalize(query);
  if (!needle) return [];
  return players
    .filter((player) => normalize(player.riotId).includes(needle))
    .sort((a, b) => b.at - a.at)
    .slice(0, MAX_SUGGESTIONS);
}

/** 화면 글자에서 (공백 무시로) 일치하는 범위 [시작, 끝) — 굵게 보여 줄 곳 */
export function matchRange(text: string, query: string): [number, number] | null {
  const needle = normalize(query);
  if (!needle) return null;
  const positions: number[] = [];
  let compact = "";
  [...text].forEach((char, index) => {
    if (/\s/.test(char)) return;
    positions.push(index);
    compact += char.toLowerCase();
  });
  const found = compact.indexOf(needle);
  if (found < 0) return null;
  const chars = [...text];
  const start = positions[found] ?? 0;
  const endChar = positions[found + needle.length - 1] ?? start;
  // 코드 포인트 위치 → 문자열 위치
  const toOffset = (charIndex: number) => chars.slice(0, charIndex).join("").length;
  return [toOffset(start), toOffset(endChar + 1)];
}

function load(): KnownPlayer[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is KnownPlayer =>
        typeof p === "object" &&
        p !== null &&
        typeof p.riotId === "string" &&
        typeof p.at === "number",
    );
  } catch {
    return [];
  }
}

function save(players: KnownPlayer[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(players));
  } catch {
    // 저장이 막힌 환경에서는 이번 실행에만 남는다
  }
}

interface KnownPlayersState {
  players: KnownPlayer[];
  remember: (incoming: KnownPlayer[]) => void;
}

export const useKnownPlayersStore = create<KnownPlayersState>()((set, get) => ({
  players: load(),
  remember: (incoming) => {
    if (incoming.length === 0) return;
    const players = mergePlayers(get().players, incoming);
    set({ players });
    save(players);
  },
}));

/** 경기 상세에 나온 사람 (태그가 있는 Riot ID 만, 그 화면의 "나"는 빼고) */
export function playersFromDetail(
  rows: PlayerRow[],
  source: KnownSource,
  at: number = Date.now(),
): KnownPlayer[] {
  return rows
    .filter((row) => !row.me && row.name && row.tag)
    .map((row) => ({
      riotId: `${row.name}#${row.tag}`,
      source,
      championId: row.championId,
      profileIconId: null,
      at,
    }));
}
