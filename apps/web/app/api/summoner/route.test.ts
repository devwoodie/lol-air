import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitForTest } from "../../../lib/rate-limit";
import { TEST_KEY, bodyText, json, request, stubRiot } from "../../../lib/test-riot";
import { GET } from "./route";

const PUUID = "p".repeat(78);

const RIOT = {
  "/riot/account/v1/accounts/by-riot-id/": {
    body: { puuid: PUUID, gameName: "바람의검객", tagLine: "KR1" },
  },
  "/lol/summoner/v4/summoners/by-puuid/": {
    body: { puuid: PUUID, profileIconId: 29, summonerLevel: 287 },
  },
  "/lol/league/v4/entries/by-puuid/": {
    body: [
      {
        queueType: "RANKED_SOLO_5x5",
        tier: "EMERALD",
        rank: "II",
        leaguePoints: 54,
        wins: 120,
        losses: 98,
      },
    ],
  },
};

const search = (riotId: string, extra = "") =>
  GET(request(`/api/summoner?riotId=${encodeURIComponent(riotId)}${extra}`));

beforeEach(() => {
  vi.stubEnv("RIOT_API_KEY", TEST_KEY);
  vi.stubEnv("RIOT_API_BASE_OVERRIDE", "");
  resetRateLimitForTest();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("GET /api/summoner", () => {
  it("계정 → 소환사 → 랭크를 합친다 (계정은 asia, 나머지는 kr)", async () => {
    const { calls } = stubRiot(RIOT);
    const response = await search("바람의검객#KR1");
    expect(response.status).toBe(200);
    expect(await json(response)).toEqual({
      puuid: PUUID,
      gameName: "바람의검객",
      tagLine: "KR1",
      profileIconId: 29,
      summonerLevel: 287,
      ranks: {
        solo: { tier: "EMERALD", division: "II", leaguePoints: 54, wins: 120, losses: 98 },
        flex: null,
      },
    });
    expect(calls.map((c) => new URL(c.url).host)).toEqual([
      "asia.api.riotgames.com",
      "kr.api.riotgames.com",
      "kr.api.riotgames.com",
    ]);
    expect(calls[0]?.url).toContain(`/by-riot-id/${encodeURIComponent("바람의검객")}/KR1`);
    expect(response.headers.get("Cache-Control")).toBe(
      "public, s-maxage=60, stale-while-revalidate=300",
    );
    expect(await bodyText(response)).not.toContain(TEST_KEY);
  });

  it.each([
    ["이름만", "바람의검객"],
    ["태그가 너무 김", "바람의검객#KR1234"],
    ["태그 비었음", "바람의검객#"],
    ["#이 두 개", "a#b#c"],
  ])("형식이 틀리면 400 (%s)", async (_, riotId) => {
    const { fetchMock } = stubRiot(RIOT);
    const response = await search(riotId);
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("한글 자모·짧은 태그도 그대로 Riot 에 (URL 인코딩)", async () => {
    const { calls } = stubRiot(RIOT);
    expect((await search("ㄴㅇㄹ#ㅇㄹ")).status).toBe(200);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/riot/account/v1/accounts/by-riot-id/${encodeURIComponent("ㄴㅇㄹ")}/${encodeURIComponent("ㅇㄹ")}`,
    );
    expect((await search("a b#K")).status).toBe(200);
    expect(calls.at(-3)?.url).toContain(`/by-riot-id/a%20b/K`);
  });

  it("모르는 플랫폼은 400", async () => {
    stubRiot(RIOT);
    expect((await search("바람의검객#KR1", "&platform=mars")).status).toBe(400);
  });

  it("없는 계정은 404 소환사를 찾을 수 없어요 (Riot 원문 없음)", async () => {
    stubRiot({
      ...RIOT,
      "/riot/account": {
        status: 404,
        body: { status: { message: "Data not found - secret detail" } },
      },
    });
    const response = await search("없는사람#KR1");
    expect(response.status).toBe(404);
    expect(await json(response)).toEqual({ error: "소환사를 찾을 수 없어요" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("Riot 429 는 Retry-After 를 그대로", async () => {
    stubRiot({ ...RIOT, "/lol/league": { status: 429, headers: { "Retry-After": "12" } } });
    const response = await search("바람의검객#KR1");
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("12");
    expect(await json(response)).toEqual({ error: "잠시 후 다시 시도해 주세요" });
  });

  it("키가 없으면 503, Riot 은 부르지 않는다", async () => {
    vi.stubEnv("RIOT_API_KEY", "");
    const { fetchMock } = stubRiot(RIOT);
    const response = await search("바람의검객#KR1");
    expect(response.status).toBe(503);
    expect(await json(response)).toEqual({ error: "검색 서버 설정이 아직 안 됐어요" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Riot 이 이상하면 502, 주소·키를 드러내지 않는다", async () => {
    stubRiot({ ...RIOT, "/lol/summoner": { status: 500 } });
    const response = await search("바람의검객#KR1");
    expect(response.status).toBe(502);
    const text = await bodyText(response);
    expect(text).not.toContain(TEST_KEY);
    expect(text).not.toContain("riotgames.com");
  });

  it("IP 별 호출 제한을 넘으면 429", async () => {
    stubRiot(RIOT);
    const statuses: number[] = [];
    for (let i = 0; i < 40; i += 1) statuses.push((await search("바람의검객#KR1")).status);
    expect(statuses).toContain(429);
    expect(statuses[0]).toBe(200);
  });
});
