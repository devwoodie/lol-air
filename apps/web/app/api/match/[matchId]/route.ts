import { MatchIdSchema, PlatformSchema, compactMatchV5, regionOf } from "@lol-air/shared";
import { riotGet } from "../../../../lib/riot";
import {
  CACHE,
  badShape,
  invalid,
  ok,
  rateLimited,
  riotFailure,
} from "../../../../lib/search-response";

/** GET /api/match/KR_7412000000 → match-v5 를 화면에 필요한 것만 줄인 모양 */
export async function GET(request: Request, { params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const valid = MatchIdSchema.safeParse(matchId);
  // 지역은 matchId 앞부분(플랫폼)으로 정한다
  const platform = PlatformSchema.safeParse(matchId.split("_")[0]?.toLowerCase());
  if (!valid.success || !platform.success) return invalid();

  const limited = rateLimited(request);
  if (limited) return limited;

  const result = await riotGet(regionOf(platform.data), `/lol/match/v5/matches/${valid.data}`);
  if (!result.ok) return riotFailure(result, "경기를 찾을 수 없어요");
  const match = compactMatchV5(result.data);
  if (!match) return badShape();
  return ok(match, CACHE.match);
}
