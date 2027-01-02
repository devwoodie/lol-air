import { z } from "zod";
import { RuneInfoSchema } from "./runes";

/** 경기 결과. 다시하기(remake)는 승패에서 뺀다 */
export const MatchResultSchema = z.enum(["win", "loss", "remake"]);
export type MatchResult = z.infer<typeof MatchResultSchema>;

/** 전적 목록 한 줄 (내 기록). get_recent_matches */
export const MatchSummarySchema = z.object({
  gameId: z.number().int(),
  /** 검색 전적(match-v5)의 matchId. 내 전적(LCU)은 null */
  matchId: z.string().nullable(),
  /** 시작 시각 (ms) */
  createdAt: z.number(),
  durationSec: z.number().int().nonnegative(),
  queueId: z.number().int(),
  queueName: z.string(),
  result: MatchResultSchema,
  championId: z.number().int(),
  championName: z.string(),
  championLevel: z.number().int(),
  spells: z.array(RuneInfoSchema),
  keystone: RuneInfoSchema.nullable(),
  subStyle: RuneInfoSchema.nullable(),
  kills: z.number().int(),
  deaths: z.number().int(),
  assists: z.number().int(),
  /** "3.50" 또는 "Perfect" */
  kda: z.string(),
  cs: z.number().int(),
  csPerMinute: z.number(),
  /** 7칸, 빈 칸은 null */
  items: z.array(RuneInfoSchema.nullable()),
});
export type MatchSummary = z.infer<typeof MatchSummarySchema>;

export const MatchListSchema = z.array(MatchSummarySchema);

export const PlayerRowSchema = z.object({
  name: z.string(),
  tag: z.string().nullable(),
  me: z.boolean(),
  championId: z.number().int(),
  championName: z.string(),
  championLevel: z.number().int(),
  kills: z.number().int(),
  deaths: z.number().int(),
  assists: z.number().int(),
  kda: z.string(),
  damage: z.number().int(),
  gold: z.number().int(),
  cs: z.number().int(),
  visionScore: z.number().int(),
  items: z.array(RuneInfoSchema.nullable()),
});
export type PlayerRow = z.infer<typeof PlayerRowSchema>;

export const TeamViewSchema = z.object({
  teamId: z.number().int(),
  result: MatchResultSchema,
  players: z.array(PlayerRowSchema),
});
export type TeamView = z.infer<typeof TeamViewSchema>;

/** 경기 상세 (우리 팀 먼저). get_match_detail */
export const MatchDetailSchema = z.object({
  gameId: z.number().int(),
  durationSec: z.number().int().nonnegative(),
  queueName: z.string(),
  /** 그 판 챔피언 피해량 최대값 (막대 기준) */
  maxDamage: z.number().int().nonnegative(),
  teams: z.array(TeamViewSchema),
  /** 이름표를 못 받아 이름이 비었으면 false (다시 받으면 채워진다) */
  namesReady: z.boolean().optional(),
});
export type MatchDetail = z.infer<typeof MatchDetailSchema>;
