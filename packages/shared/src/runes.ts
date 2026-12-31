import { z } from "zod";

/**
 * 챔피언 선택·추천 룬. 데스크톱 앱 Rust 층(src-tauri/src/runes)이
 * get_champ_select 명령과 champselect://changed 이벤트로 보내는 모양.
 */

export const RuneInfoSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  iconUrl: z.string().nullable(),
});
export type RuneInfo = z.infer<typeof RuneInfoSchema>;

export const RecommendationSchema = z.object({
  index: z.number().int().min(0),
  keystone: RuneInfoSchema,
  primaryStyle: RuneInfoSchema,
  subStyle: RuneInfoSchema,
  /** 핵심·주 3·보조 2·파편 3 = 9개 */
  perks: z.array(RuneInfoSchema),
  /** 9개가 다 있어 페이지로 만들 수 있는지 */
  applicable: z.boolean(),
});
export type Recommendation = z.infer<typeof RecommendationSchema>;

/** pagesFull · invalidPerks · notInChampSelect · lcu */
export const RuneErrorSchema = z.object({
  kind: z.string(),
  message: z.string(),
});
export type RuneError = z.infer<typeof RuneErrorSchema>;

export const ChampSelectViewSchema = z.object({
  active: z.boolean(),
  championId: z.number().int().nullable(),
  championName: z.string().nullable(),
  /** top · jungle · middle · bottom · utility */
  position: z.string().nullable(),
  locked: z.boolean(),
  recommendations: z.array(RecommendationSchema),
  appliedIndex: z.number().int().nullable(),
  error: RuneErrorSchema.nullable(),
});
export type ChampSelectView = z.infer<typeof ChampSelectViewSchema>;

/** runes://applied */
export const RunesAppliedEventSchema = z.object({
  pageName: z.string(),
  ok: z.boolean(),
  error: RuneErrorSchema.nullable(),
});
export type RunesAppliedEvent = z.infer<typeof RunesAppliedEventSchema>;
