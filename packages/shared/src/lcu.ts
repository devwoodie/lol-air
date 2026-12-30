import { z } from "zod";

/**
 * 데스크톱 앱 Rust 층(src-tauri/src/lcu)이 화면에 넘기는 값.
 * 원본 LCU 응답이 아니라 Rust 가 필요한 필드만 골라 camelCase 로 바꾼 모양이다.
 */

/** 대기(처음부터 클라이언트 없음) / 연결됨 / 끊김(연결됐다가 꺼짐) */
export const ConnectionStatusSchema = z.enum(["waiting", "connected", "disconnected"]);
export type ConnectionStatus = z.infer<typeof ConnectionStatusSchema>;

export const SummonerSchema = z.object({
  gameName: z.string(),
  tagLine: z.string(),
  profileIconId: z.number().int(),
  summonerLevel: z.number().int(),
  puuid: z.string(),
});
export type Summoner = z.infer<typeof SummonerSchema>;

/** 큐 하나의 랭크. 배치 전이면 tier·division 이 null. */
export const QueueRankSchema = z.object({
  tier: z.string().nullable(),
  division: z.string().nullable(),
  leaguePoints: z.number().int(),
  wins: z.number().int(),
  losses: z.number().int(),
});
export type QueueRank = z.infer<typeof QueueRankSchema>;

/** 솔로·자유 랭크. 큐 정보가 아예 없으면 null. */
export const RankedStatsSchema = z.object({
  solo: QueueRankSchema.nullable(),
  flex: QueueRankSchema.nullable(),
});
export type RankedStats = z.infer<typeof RankedStatsSchema>;

/** `lcu://event` 로 오는 웹소켓 이벤트 */
export const LcuEventSchema = z.object({
  uri: z.string(),
  eventType: z.string(),
  data: z.unknown(),
});
export type LcuEvent = z.infer<typeof LcuEventSchema>;

/** get_game_version: 롤 패치 앞 두 자리. latest 면 클라이언트가 아니라 Data Dragon 최신 버전 */
export const GameVersionSchema = z.object({
  version: z.string(),
  latest: z.boolean(),
});
export type GameVersion = z.infer<typeof GameVersionSchema>;
