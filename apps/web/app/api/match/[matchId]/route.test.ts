import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitForTest } from "../../../../lib/rate-limit";
import { TEST_KEY, bodyText, json, request, stubRiot } from "../../../../lib/test-riot";
import { GET } from "./route";

const MATCH = {
  metadata: { matchId: "KR_7412000000", participants: [] },
  info: {
    gameCreation: 1,
    gameStartTimestamp: 2,
    gameDuration: 1690,
    queueId: 420,
    participants: [
      {
        puuid: "p".repeat(78),
        riotIdGameName: "바람의검객",
        riotIdTagline: "KR1",
        teamId: 100,
        win: true,
        championId: 103,
        challenges: { secret: "big" },
      },
    ],
    teams: [{ teamId: 100, win: true }],
  },
};

const get = (matchId: string) =>
  GET(request(`/api/match/${matchId}`), { params: Promise.resolve({ matchId }) });

beforeEach(() => {
  vi.stubEnv("RIOT_API_KEY", TEST_KEY);
  vi.stubEnv("RIOT_API_BASE_OVERRIDE", "");
  resetRateLimitForTest();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GET /api/match/{matchId}", () => {
  it("필요한 필드만 줄여서, 끝난 경기라 오래 캐시", async () => {
    const { calls } = stubRiot({ "/lol/match/v5/matches/KR_7412000000": { body: MATCH } });
    const response = await get("KR_7412000000");
    expect(response.status).toBe(200);
    const body = await json(response);
    expect(body).toMatchObject({ matchId: "KR_7412000000", startedAt: 2, durationSec: 1690 });
    expect(body.participants[0]).toMatchObject({ gameName: "바람의검객", championId: 103 });
    expect(JSON.stringify(body)).not.toContain("challenges");
    expect(new URL(calls[0]?.url ?? "").host).toBe("asia.api.riotgames.com");
    expect(response.headers.get("Cache-Control")).toBe("public, s-maxage=31536000, immutable");
    expect(await bodyText(response)).not.toContain(TEST_KEY);
  });

  it("지역은 matchId 앞부분(플랫폼)으로", async () => {
    const { calls } = stubRiot({
      "/lol/match": { body: { ...MATCH, metadata: { matchId: "NA1_5" } } },
    });
    await get("NA1_5");
    expect(new URL(calls[0]?.url ?? "").host).toBe("americas.api.riotgames.com");
  });

  it.each(["kr_1", "../x", "XX9_1", "KR_abc"])("형식·플랫폼이 틀리면 400 (%s)", async (id) => {
    const { fetchMock } = stubRiot({});
    expect((await get(id)).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("없는 경기 404, 모양이 다르면 502", async () => {
    stubRiot({ "/lol/match/v5/matches/KR_2": { body: { new: "shape" } } });
    const missing = await get("KR_1");
    expect(missing.status).toBe(404);
    expect(await json(missing)).toEqual({ error: "경기를 찾을 수 없어요" });
    expect((await get("KR_2")).status).toBe(502);
  });

  it("429 는 Retry-After 전달", async () => {
    stubRiot({ "/lol/match": { status: 429, headers: { "Retry-After": "9" } } });
    const response = await get("KR_1");
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("9");
  });
});
