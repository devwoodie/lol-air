import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SearchMatchSchema, SearchSummonerSchema } from "@lol-air/shared";
import { resetRateLimitForTest } from "../../lib/rate-limit";
import { json, request } from "../../lib/test-riot";
import { GET as getMatch } from "./match/[matchId]/route";
import { GET as getMatches } from "./matches/route";
import { GET as getSummoner } from "./summoner/route";

/**
 * 가짜 Riot 서버(pnpm mock:riot)를 켠 채로만 돈다:
 * MOCK_RIOT_URL=http://127.0.0.1:3901 pnpm --filter @lol-air/web exec vitest run app/api/mock-riot.integration.test.ts
 */
const MOCK_RIOT_URL = process.env.MOCK_RIOT_URL;

describe.skipIf(!MOCK_RIOT_URL)("가짜 Riot 서버로 세 라우트", () => {
  beforeAll(() => {
    vi.stubEnv("RIOT_API_KEY", "mock-key");
    vi.stubEnv("RIOT_API_BASE_OVERRIDE", MOCK_RIOT_URL ?? "");
    resetRateLimitForTest();
  });
  afterAll(() => vi.unstubAllEnvs());

  it("검색 → 10판씩 → 경기 상세", async () => {
    const summoner = await getSummoner(
      request(`/api/summoner?riotId=${encodeURIComponent("바람의검객#KR1")}`),
    );
    expect(summoner.status).toBe(200);
    const { puuid, ranks } = SearchSummonerSchema.parse(await json(summoner));
    expect(ranks.solo?.tier).toBe("EMERALD");

    const first = await json(
      await getMatches(request(`/api/matches?puuid=${puuid}&start=0&count=10`)),
    );
    const third = await json(
      await getMatches(request(`/api/matches?puuid=${puuid}&start=20&count=10`)),
    );
    expect(first.matchIds).toHaveLength(10);
    // 25판이라 세 번째는 5판
    expect(third.matchIds).toHaveLength(5);

    const matchId = first.matchIds[0];
    const detail = await getMatch(request(`/api/match/${matchId}`), {
      params: Promise.resolve({ matchId }),
    });
    const match = SearchMatchSchema.parse(await json(detail));
    expect(match.participants).toHaveLength(10);
    expect(match.participants.some((p) => p.puuid === puuid)).toBe(true);

    const missing = await getSummoner(
      request(`/api/summoner?riotId=${encodeURIComponent("없는사람#KR1")}`),
    );
    expect(missing.status).toBe(404);
  });
});
