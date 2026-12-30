/**
 * Riot API 호출. 키는 서버 환경 변수 RIOT_API_KEY 에만 있고, X-Riot-Token 헤더로만 보낸다.
 * 주소·키·Riot 원문은 결과에 담지 않는다 (라우트가 짧은 한국어 문구로 바꾼다).
 */

const TIMEOUT_MS = 8000;

/** Riot 라우팅 값: 지역(asia 등) 또는 플랫폼(kr 등) */
export type RiotHost = string;

export type RiotResult =
  | { ok: true; data: unknown }
  | { ok: false; reason: "notConfigured" | "notFound" | "upstream" }
  | { ok: false; reason: "rateLimited"; retryAfter: string | null };

function baseUrl(host: RiotHost): string {
  // 가짜 Riot 서버(scripts/mock-riot)로 개발·확인할 때만
  const override = process.env.RIOT_API_BASE_OVERRIDE?.trim();
  if (override) return override.replace(/\/+$/, "");
  return `https://${host}.api.riotgames.com`;
}

export async function riotGet(host: RiotHost, path: string): Promise<RiotResult> {
  const key = process.env.RIOT_API_KEY?.trim();
  if (!key) return { ok: false, reason: "notConfigured" };
  try {
    const response = await fetch(`${baseUrl(host)}${path}`, {
      headers: { "X-Riot-Token": key, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (response.status === 404) return { ok: false, reason: "notFound" };
    if (response.status === 429) {
      return { ok: false, reason: "rateLimited", retryAfter: response.headers.get("Retry-After") };
    }
    if (!response.ok) return { ok: false, reason: "upstream" };
    return { ok: true, data: await response.json() };
  } catch {
    // 타임아웃·네트워크 오류. 원인(주소 포함)은 밖으로 내보내지 않는다
    return { ok: false, reason: "upstream" };
  }
}
