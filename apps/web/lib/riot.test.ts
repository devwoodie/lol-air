import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { riotGet } from "./riot";
import { TEST_KEY, stubRiot } from "./test-riot";

beforeEach(() => {
  vi.stubEnv("RIOT_API_KEY", TEST_KEY);
  vi.stubEnv("RIOT_API_BASE_OVERRIDE", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("riotGet", () => {
  it("라우팅 값 호스트로, 키는 X-Riot-Token 헤더에만", async () => {
    const { calls } = stubRiot({ "/riot/account": { body: { puuid: "p" } } });
    const result = await riotGet("asia", "/riot/account/v1/accounts/by-riot-id/a/b");
    expect(result).toEqual({ ok: true, data: { puuid: "p" } });
    expect(calls[0]?.url).toBe(
      "https://asia.api.riotgames.com/riot/account/v1/accounts/by-riot-id/a/b",
    );
    expect(calls[0]?.url).not.toContain(TEST_KEY);
    expect(calls[0]?.headers.get("X-Riot-Token")).toBe(TEST_KEY);
  });

  it("RIOT_API_BASE_OVERRIDE 가 있으면 그 주소로", async () => {
    vi.stubEnv("RIOT_API_BASE_OVERRIDE", "http://127.0.0.1:3901/");
    const { calls } = stubRiot({ "/lol": { body: [] } });
    await riotGet("kr", "/lol/league/v4/entries/by-puuid/p");
    expect(calls[0]?.url).toBe("http://127.0.0.1:3901/lol/league/v4/entries/by-puuid/p");
  });

  it("키가 없으면 부르지 않고 notConfigured", async () => {
    vi.stubEnv("RIOT_API_KEY", "");
    const { fetchMock } = stubRiot({});
    expect(await riotGet("asia", "/x")).toEqual({ ok: false, reason: "notConfigured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("404 · 429(Retry-After) · 그 밖", async () => {
    stubRiot({
      "/nf": { status: 404 },
      "/limit": { status: 429, headers: { "Retry-After": "7" } },
      "/boom": { status: 503 },
    });
    expect(await riotGet("asia", "/nf")).toEqual({ ok: false, reason: "notFound" });
    expect(await riotGet("asia", "/limit")).toEqual({
      ok: false,
      reason: "rateLimited",
      retryAfter: "7",
    });
    expect(await riotGet("asia", "/boom")).toEqual({ ok: false, reason: "upstream" });
  });

  it("네트워크 오류·타임아웃은 upstream", async () => {
    stubRiot({
      "/x": () => {
        throw new TypeError("fetch failed");
      },
    });
    expect(await riotGet("asia", "/x")).toEqual({ ok: false, reason: "upstream" });
  });
});
