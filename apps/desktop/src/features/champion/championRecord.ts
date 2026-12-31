import type { ChampionRecord } from "@lol-air/shared";

/** "최근 5판 3승 2패 · KDA 3.2", 기록이 없으면 "최근 기록이 없어요" */
export function championRecordLabel(record: ChampionRecord): string {
  if (record.games === 0) return "최근 기록이 없어요";
  const base = `최근 ${record.games}판 ${record.wins}승 ${record.losses}패`;
  return record.kda ? `${base} · KDA ${record.kda}` : base;
}
