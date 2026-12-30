import {
  DEFAULT_PLATFORM,
  MatchIdSchema,
  PlatformSchema,
  PuuidSchema,
  regionOf,
} from "@lol-air/shared";
import { z } from "zod";
import { riotGet } from "../../../lib/riot";
import {
  CACHE,
  badShape,
  invalid,
  ok,
  rateLimited,
  riotFailure,
} from "../../../lib/search-response";

/** 한 번에 10판까지 (더 보기로 10판씩) */
const MAX_COUNT = 10;

const QuerySchema = z.object({
  puuid: PuuidSchema,
  start: z.coerce.number().int().min(0).max(1000).default(0),
  count: z.coerce.number().int().min(1).max(MAX_COUNT).default(MAX_COUNT),
  platform: PlatformSchema.default(DEFAULT_PLATFORM),
});

/** GET /api/matches?puuid=&start=0&count=10 → { matchIds } (최근 것 먼저) */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = QuerySchema.safeParse({
    puuid: params.get("puuid") ?? undefined,
    start: params.get("start") ?? undefined,
    count: params.get("count") ?? undefined,
    platform: params.get("platform") ?? undefined,
  });
  if (!query.success) return invalid();

  const limited = rateLimited(request);
  if (limited) return limited;

  const { puuid, start, count, platform } = query.data;
  const result = await riotGet(
    regionOf(platform),
    `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?start=${start}&count=${count}`,
  );
  if (!result.ok) return riotFailure(result, "소환사를 찾을 수 없어요");
  const matchIds = z.array(MatchIdSchema).safeParse(result.data);
  if (!matchIds.success) return badShape();
  return ok({ matchIds: matchIds.data }, CACHE.matchIds);
}
