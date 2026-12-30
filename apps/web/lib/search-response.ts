import type { RiotResult } from "./riot";
import { takeRequest } from "./rate-limit";

export const CACHE = {
  /** 소환사·랭크: 1분, 그 뒤 5분은 옛 값을 주며 새로 받기 */
  summoner: "public, s-maxage=60, stale-while-revalidate=300",
  matchIds: "public, s-maxage=60",
  /** 끝난 경기는 바뀌지 않는다 */
  match: "public, s-maxage=31536000, immutable",
} as const;

const MESSAGE = {
  invalid: "검색어 형식이 올바르지 않아요",
  notConfigured: "검색 서버 설정이 아직 안 됐어요",
  rateLimited: "잠시 후 다시 시도해 주세요",
  upstream: "Riot 서버에서 정보를 받지 못했어요",
} as const;

export function ok(body: unknown, cacheControl: string): Response {
  return Response.json(body, { headers: { "Cache-Control": cacheControl } });
}

/** 오류는 캐시하지 않는다. 문구는 짧은 한국어만 (Riot 원문·주소·키 없음) */
export function fail(
  status: number,
  error: string,
  headers: Record<string, string> = {},
): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

export function invalid(): Response {
  return fail(400, MESSAGE.invalid);
}

/** Riot 실패 → 응답. notFound 문구는 라우트마다 다르다 */
export function riotFailure(
  result: Exclude<RiotResult, { ok: true }>,
  notFoundMessage: string,
): Response {
  switch (result.reason) {
    case "notConfigured":
      return fail(503, MESSAGE.notConfigured);
    case "notFound":
      return fail(404, notFoundMessage);
    case "rateLimited":
      return fail(
        429,
        MESSAGE.rateLimited,
        result.retryAfter ? { "Retry-After": result.retryAfter } : {},
      );
    default:
      return fail(502, MESSAGE.upstream);
  }
}

/** 우리 서버의 IP 별 제한. 넘으면 429 응답, 아니면 null */
export function rateLimited(request: Request): Response | null {
  const result = takeRequest(request);
  return result.allowed
    ? null
    : fail(429, MESSAGE.rateLimited, { "Retry-After": String(result.retryAfterSec) });
}

export function badShape(): Response {
  return fail(502, MESSAGE.upstream);
}
