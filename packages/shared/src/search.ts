import { z } from "zod";
import { RankedStatsSchema, type QueueRank, type RankedStats } from "./lcu";

/** match-v5 matchId: `KR_7412000000` */
export const MatchIdSchema = z.string().regex(/^[A-Z0-9]{2,5}_\d{1,15}$/);

/** Riot puuid (보통 78자). 경로에 넣으므로 안전한 글자만 */
export const PuuidSchema = z.string().regex(/^[A-Za-z0-9_-]{20,100}$/);

/** 검색 서버 GET /api/summoner 응답. 랭크는 데스크톱 1단계(LCU) 모양과 같다 */
export const SearchSummonerSchema = z.object({
  puuid: z.string(),
  gameName: z.string(),
  tagLine: z.string(),
  profileIconId: z.number().int(),
  summonerLevel: z.number().int(),
  ranks: RankedStatsSchema,
});
export type SearchSummoner = z.infer<typeof SearchSummonerSchema>;

/** GET /api/matches 응답 */
export const SearchMatchIdsSchema = z.object({ matchIds: z.array(MatchIdSchema) });

/** 검색 경기 참가자: match-v5 participant 에서 화면에 필요한 것만 (id 만, 이름·아이콘은 앱이 붙인다) */
export const SearchParticipantSchema = z.object({
  puuid: z.string(),
  gameName: z.string(),
  tagLine: z.string(),
  teamId: z.number().int(),
  win: z.boolean(),
  /** 다시하기 (gameEndedInEarlySurrender) */
  remake: z.boolean(),
  championId: z.number().int(),
  champLevel: z.number().int(),
  spell1Id: z.number().int(),
  spell2Id: z.number().int(),
  keystoneId: z.number().int(),
  subStyleId: z.number().int(),
  /** item0~6, 빈 칸 0 */
  items: z.array(z.number().int()).length(7),
  kills: z.number().int(),
  deaths: z.number().int(),
  assists: z.number().int(),
  cs: z.number().int(),
  gold: z.number().int(),
  damage: z.number().int(),
  visionScore: z.number().int(),
});
export type SearchParticipant = z.infer<typeof SearchParticipantSchema>;

/** GET /api/match/{matchId} 응답: match-v5 를 줄인 모양 */
export const SearchMatchSchema = z.object({
  matchId: z.string(),
  /** 시작 시각 (ms) */
  startedAt: z.number(),
  durationSec: z.number().int().nonnegative(),
  queueId: z.number().int(),
  teams: z.array(z.object({ teamId: z.number().int(), win: z.boolean() })),
  participants: z.array(SearchParticipantSchema),
});
export type SearchMatch = z.infer<typeof SearchMatchSchema>;

const num = z.number().catch(0);
const int = z.number().int().catch(0);
const str = z.string().catch("");
const bool = z.boolean().catch(false);

/** match-v5 를 관대하게 읽는다(필드가 없으면 기본값) */
const RawParticipantSchema = z.object({
  puuid: z.string(),
  riotIdGameName: str.optional(),
  riotIdTagline: str.optional(),
  teamId: int.optional(),
  win: bool.optional(),
  gameEndedInEarlySurrender: bool.optional(),
  championId: int.optional(),
  champLevel: int.optional(),
  summoner1Id: int.optional(),
  summoner2Id: int.optional(),
  perks: z
    .object({
      styles: z
        .array(
          z.object({
            style: int.optional(),
            selections: z
              .array(z.object({ perk: int.optional() }))
              .catch([])
              .optional(),
          }),
        )
        .catch([]),
    })
    .optional()
    .catch(undefined),
  item0: int.optional(),
  item1: int.optional(),
  item2: int.optional(),
  item3: int.optional(),
  item4: int.optional(),
  item5: int.optional(),
  item6: int.optional(),
  kills: int.optional(),
  deaths: int.optional(),
  assists: int.optional(),
  totalMinionsKilled: int.optional(),
  neutralMinionsKilled: int.optional(),
  goldEarned: int.optional(),
  totalDamageDealtToChampions: int.optional(),
  visionScore: int.optional(),
});

const RawMatchSchema = z.object({
  metadata: z.object({ matchId: z.string() }),
  info: z.object({
    gameCreation: num.optional(),
    gameStartTimestamp: num.optional(),
    gameDuration: int.optional(),
    queueId: int.optional(),
    participants: z.array(RawParticipantSchema),
    teams: z
      .array(z.object({ teamId: int, win: bool }))
      .catch([])
      .optional(),
  }),
});

function compactParticipant(p: z.infer<typeof RawParticipantSchema>): SearchParticipant {
  const [primary, secondary] = p.perks?.styles ?? [];
  const cs = (p.totalMinionsKilled ?? 0) + (p.neutralMinionsKilled ?? 0);
  return {
    puuid: p.puuid,
    gameName: p.riotIdGameName ?? "",
    tagLine: p.riotIdTagline ?? "",
    teamId: p.teamId ?? 0,
    win: p.win ?? false,
    remake: p.gameEndedInEarlySurrender ?? false,
    championId: p.championId ?? 0,
    champLevel: p.champLevel ?? 0,
    spell1Id: p.summoner1Id ?? 0,
    spell2Id: p.summoner2Id ?? 0,
    keystoneId: primary?.selections?.[0]?.perk ?? 0,
    subStyleId: secondary?.style ?? 0,
    items: [p.item0, p.item1, p.item2, p.item3, p.item4, p.item5, p.item6].map((id) => id ?? 0),
    kills: p.kills ?? 0,
    deaths: p.deaths ?? 0,
    assists: p.assists ?? 0,
    cs,
    gold: p.goldEarned ?? 0,
    damage: p.totalDamageDealtToChampions ?? 0,
    visionScore: p.visionScore ?? 0,
  };
}

/** match-v5 경기 → 검색 경기. 모양이 다르면 null */
export function compactMatchV5(raw: unknown): SearchMatch | null {
  const parsed = RawMatchSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { metadata, info } = parsed.data;
  return {
    matchId: metadata.matchId,
    startedAt: info.gameStartTimestamp ?? info.gameCreation ?? 0,
    durationSec: Math.max(0, info.gameDuration ?? 0),
    queueId: info.queueId ?? 0,
    teams: info.teams ?? [],
    participants: info.participants.map(compactParticipant),
  };
}

const LeagueEntrySchema = z.object({
  queueType: z.string(),
  tier: z.string().nullable().catch(null),
  rank: z.string().nullable().catch(null),
  leaguePoints: int,
  wins: int,
  losses: int,
});

const QUEUE_TYPES = { solo: "RANKED_SOLO_5x5", flex: "RANKED_FLEX_SR" } as const;

/** league-v4 entries → { solo, flex } (데스크톱 랭크 카드 모양) */
export function leagueEntriesToRanks(raw: unknown): RankedStats {
  const entries = z.array(z.unknown()).catch([]).parse(raw);
  const parsed = entries.flatMap((entry) => {
    const result = LeagueEntrySchema.safeParse(entry);
    return result.success ? [result.data] : [];
  });
  const rank = (queueType: string): QueueRank | null => {
    const entry = parsed.find((e) => e.queueType === queueType);
    return entry
      ? {
          tier: entry.tier,
          division: entry.rank,
          leaguePoints: entry.leaguePoints,
          wins: entry.wins,
          losses: entry.losses,
        }
      : null;
  };
  return { solo: rank(QUEUE_TYPES.solo), flex: rank(QUEUE_TYPES.flex) };
}
