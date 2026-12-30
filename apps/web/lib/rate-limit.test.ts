import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("IP 별 토큰 버킷", () => {
  it("용량만큼 허용하고, 넘으면 기다릴 초를 알려 주고, 시간이 지나면 다시 찬다", () => {
    let now = 0;
    const limiter = createRateLimiter({ capacity: 3, refillPerSecond: 1, now: () => now });
    expect([1, 2, 3].map(() => limiter.take("a").allowed)).toEqual([true, true, true]);
    expect(limiter.take("a")).toEqual({ allowed: false, retryAfterSec: 1 });
    // 다른 IP 는 따로
    expect(limiter.take("b").allowed).toBe(true);
    now = 2000;
    expect(limiter.take("a").allowed).toBe(true);
    expect(limiter.take("a").allowed).toBe(true);
    expect(limiter.take("a").allowed).toBe(false);
  });
});
