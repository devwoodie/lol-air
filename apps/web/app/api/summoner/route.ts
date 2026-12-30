import {
  DEFAULT_PLATFORM,
  PlatformSchema,
  leagueEntriesToRanks,
  parseRiotId,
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

const NOT_FOUND = "소환사를 찾을 수 없어요";

const AccountSchema = z.object({ puuid: z.string(), gameName: z.string(), tagLine: z.string() });
const SummonerSchema = z.object({
  profileIconId: z.number().int().catch(0),
  summonerLevel: z.number().int().catch(0),
});

/** GET /api/summoner?riotId=이름#태그&platform=kr → 계정 + 소환사 + 솔로·자유 랭크 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const riotId = parseRiotId(params.get("riotId") ?? "");
  const platform = PlatformSchema.safeParse(params.get("platform") ?? DEFAULT_PLATFORM);
  if (!riotId || !platform.success) return invalid();

  const limited = rateLimited(request);
  if (limited) return limited;

  const account = await riotGet(
    regionOf(platform.data),
    `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(riotId.gameName)}/${encodeURIComponent(riotId.tagLine)}`,
  );
  if (!account.ok) return riotFailure(account, NOT_FOUND);
  const parsedAccount = AccountSchema.safeParse(account.data);
  if (!parsedAccount.success) return badShape();
  const { puuid, gameName, tagLine } = parsedAccount.data;

  const summoner = await riotGet(
    platform.data,
    `/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`,
  );
  if (!summoner.ok) return riotFailure(summoner, NOT_FOUND);
  const parsedSummoner = SummonerSchema.safeParse(summoner.data);
  if (!parsedSummoner.success) return badShape();

  const league = await riotGet(
    platform.data,
    `/lol/league/v4/entries/by-puuid/${encodeURIComponent(puuid)}`,
  );
  if (!league.ok) return riotFailure(league, NOT_FOUND);

  return ok(
    { puuid, gameName, tagLine, ...parsedSummoner.data, ranks: leagueEntriesToRanks(league.data) },
    CACHE.summoner,
  );
}
