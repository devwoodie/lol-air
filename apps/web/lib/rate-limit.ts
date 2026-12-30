/**
 * IP 별 토큰 버킷 (최선 노력). 서버리스 인스턴스 메모리라 인스턴스마다 따로 세고, 다시 뜨면 비워진다.
 * Vercel 무료 플랜의 IP 제한 기능은 확인 필요 — 그 전까지 이것과 Riot 429 존중으로 막는다.
 */

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export interface RateLimiterOptions {
  capacity: number;
  refillPerSecond: number;
  now?: () => number;
}

export type TakeResult = { allowed: true } | { allowed: false; retryAfterSec: number };

/** 오래된 버킷을 비우는 기준 (메모리가 계속 늘지 않게) */
const MAX_BUCKETS = 5000;

export function createRateLimiter({
  capacity,
  refillPerSecond,
  now = Date.now,
}: RateLimiterOptions) {
  const buckets = new Map<string, Bucket>();
  return {
    take(key: string): TakeResult {
      const time = now();
      const previous = buckets.get(key) ?? { tokens: capacity, updatedAt: time };
      const refilled = Math.min(
        capacity,
        previous.tokens + ((time - previous.updatedAt) / 1000) * refillPerSecond,
      );
      if (buckets.size >= MAX_BUCKETS && !buckets.has(key)) buckets.clear();
      if (refilled < 1) {
        buckets.set(key, { tokens: refilled, updatedAt: time });
        return { allowed: false, retryAfterSec: Math.ceil((1 - refilled) / refillPerSecond) };
      }
      buckets.set(key, { tokens: refilled - 1, updatedAt: time });
      return { allowed: true };
    },
    reset() {
      buckets.clear();
    },
  };
}

/** 한 IP 가 분당 30번 정도 (한 사람 검색 + 더 보기 몇 번) */
const limiter = createRateLimiter({ capacity: 30, refillPerSecond: 0.5 });

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export function takeRequest(request: Request): TakeResult {
  return limiter.take(clientIp(request));
}

export function resetRateLimitForTest() {
  limiter.reset();
}
