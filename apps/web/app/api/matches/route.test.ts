import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitForTest } from "../../../lib/rate-limit";
import { TEST_KEY, bodyText, json, request, stubRiot } from "../../../lib/test-riot";
import { GET } from "./route";

const PUUID = "p".repeat(78);

beforeEach(() => {
  vi.stubEnv("RIOT_API_KEY", TEST_KEY);
  vi.stubEnv("RIOT_API_BASE_OVERRIDE", "");
  resetRateLimitForTest();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GET /api/matches", () => {
  it("경기 id 목록 (asia, start·count 전달)", async () => {
    const { calls } = stubRiot({ "/lol/match/v5/matches/by-puuid/": { body: ["KR_2", "KR_1"] } });
    const response = await GET(request(`/api/matches?puuid=${PUUID}&start=10&count=10`));
    expect(response.status).toBe(200);
    expect(await json(response)).toEqual({ matchIds: ["KR_2", "KR_1"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.host).toBe("asia.api.riotgames.com");
    expect(url.pathname).toBe(`/lol/match/v5/matches/by-puuid/${PUUID}/ids`);
    expect(url.searchParams.get("start")).toBe("10");
    expect(url.searchParams.get("count")).toBe("10");
    expect(response.headers.get("Cache-Control")).toBe("public, s-maxage=60");
    expect(await bodyText(response)).not.toContain(TEST_KEY);
  });

  it("기본값 start 0 · count 10", async () => {
    const { calls } = stubRiot({ "/lol/match": { body: [] } });
    await GET(request(`/api/matches?puuid=${PUUID}`));
    const url = new URL(calls[0]?.url ?? "");
    expect([url.searchParams.get("start"), url.searchParams.get("count")]).toEqual(["0", "10"]);
  });

  it.each([
    ["count 가 10 초과", `puuid=${PUUID}&count=11`],
    ["음수 start", `puuid=${PUUID}&start=-1`],
    ["puuid 없음", ""],
    ["puuid 에 경로 문자", "puuid=../../x"],
  ])("검증 실패는 400 (%s)", async (_, query) => {
    const { fetchMock } = stubRiot({});
    expect((await GET(request(`/api/matches?${query}`))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("429 는 Retry-After 전달", async () => {
    stubRiot({ "/lol/match": { status: 429, headers: { "Retry-After": "3" } } });
    const response = await GET(request(`/api/matches?puuid=${PUUID}`));
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("3");
  });

  it("키가 없으면 503", async () => {
    vi.stubEnv("RIOT_API_KEY", "");
    stubRiot({});
    expect((await GET(request(`/api/matches?puuid=${PUUID}`))).status).toBe(503);
  });
});
