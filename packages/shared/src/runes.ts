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

/** 스펠 두 칸 (D = spell1, F = spell2) */
export const SpellsViewSchema = z.object({
  d: RuneInfoSchema,
  f: RuneInfoSchema,
});
export type SpellsView = z.infer<typeof SpellsViewSchema>;

/** 지금 게임의 맵: 소환사의 협곡 / 칼바람 나락 / 증강 칼바람(무작위 총력전: 아수라장) */
export const GameMapSchema = z.enum(["summonersRift", "howlingAbyss", "mayhem"]);
export type GameMap = z.infer<typeof GameMapSchema>;

export const ChampSelectViewSchema = z.object({
  active: z.boolean(),
  championId: z.number().int().nullable(),
  championName: z.string().nullable(),
  /** top · jungle · middle · bottom · utility */
  position: z.string().nullable(),
  /** 칼바람·아수라장이면 포지션 대신 그 이름, 추천 아이템은 둘 다 칼바람용. 모르는 값은 협곡으로 */
  map: GameMapSchema.catch("summonersRift"),
  locked: z.boolean(),
  recommendations: z.array(RecommendationSchema),
  appliedIndex: z.number().int().nullable(),
  error: RuneErrorSchema.nullable(),
  /** 지금 내 스펠 */
  spells: SpellsViewSchema.nullable(),
});
export type ChampSelectView = z.infer<typeof ChampSelectViewSchema>;

/** runes://applied */
export const RunesAppliedEventSchema = z.object({
  pageName: z.string(),
  ok: z.boolean(),
  error: RuneErrorSchema.nullable(),
});
export type RunesAppliedEvent = z.infer<typeof RunesAppliedEventSchema>;

/** 룬 구조 한 줄의 종류: 핵심 / 일반 / 파편 */
export const SlotKindSchema = z.enum(["keystone", "regular", "statMod"]);
export type SlotKind = z.infer<typeof SlotKindSchema>;

export const RuneSlotSchema = z.object({
  kind: SlotKindSchema,
  perks: z.array(RuneInfoSchema),
});
export type RuneSlot = z.infer<typeof RuneSlotSchema>;

/** get_rune_styles: 스타일(지배·결의…)별 줄. 게임처럼 3열로 보여 줄 때 쓴다. */
export const RuneStyleSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  iconUrl: z.string().nullable(),
  slots: z.array(RuneSlotSchema),
});
export type RuneStyle = z.infer<typeof RuneStyleSchema>;

/** get_champion_details 의 스킬 한 줄 (설명은 태그를 걷어 낸 텍스트, 줄바꿈 \n) */
export const SkillSchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string(),
  iconUrl: z.string().nullable(),
});
export type Skill = z.infer<typeof SkillSchema>;

/** get_champion_details: 이름·칭호·얼굴·스킬 (클라이언트 언어) */
export const ChampionDetailsSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  title: z.string(),
  alias: z.string(),
  iconUrl: z.string().nullable(),
  skills: z.array(SkillSchema),
});
export type ChampionDetails = z.infer<typeof ChampionDetailsSchema>;

/** get_item_build: Riot 게임 속 추천 아이템 (시작 조합 + 단계별 후보) */
export const ItemBuildSchema = z.object({
  starting: z.array(z.array(z.object({ item: RuneInfoSchema, count: z.number().int().min(1) }))),
  stages: z.array(z.array(RuneInfoSchema)),
  /** 이름표를 못 받아 이름이 비었으면 false (다시 받으면 채워진다) */
  namesReady: z.boolean().optional(),
});
export type ItemBuild = z.infer<typeof ItemBuildSchema>;

/** 선택 챔피언 머리글의 내 기록: 최근 전적에서 그 챔피언·그 맵 경기만(다시하기 제외) */
export const ChampionRecordSchema = z.object({
  games: z.number().int().min(0),
  wins: z.number().int().min(0),
  losses: z.number().int().min(0),
  /** "3.2" 또는 "Perfect". 경기가 없으면 null */
  kda: z.string().nullable(),
});
export type ChampionRecord = z.infer<typeof ChampionRecordSchema>;
