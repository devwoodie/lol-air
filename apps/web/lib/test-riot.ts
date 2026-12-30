import { vi } from "vitest";

/** 테스트용 가짜 Riot: 경로(앞부분) → 응답. 부른 주소와 헤더를 기록한다 */
export const TEST_KEY = "RGAPI-test-secret-key-0000";

type Reply = { status?: number; body?: unknown; headers?: Record<string, string> };

export function stubRiot(routes: Record<string, Reply | (() => never)>) {
  const calls: { url: string; headers: Headers }[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, headers: new Headers(init?.headers) });
    const path = new URL(url).pathname;
    // 나중에 넣은(덮어쓴) 경로가 이긴다
    const key = Object.keys(routes).findLast((prefix) => path.startsWith(prefix));
    const reply = key
      ? routes[key]
      : { status: 404, body: { status: { message: "Data not found" } } };
    if (typeof reply === "function") reply();
    const { status = 200, body = {}, headers = {} } = reply as Reply;
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json", ...headers },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

export function request(path: string, ip = "203.0.113.1") {
  return new Request(`http://localhost:3000${path}`, { headers: { "x-forwarded-for": ip } });
}

/** 본문을 여러 번 읽을 수 있게 복사해서 읽는다 */
export async function bodyText(response: Response) {
  return response.clone().text();
}

export async function json(response: Response) {
  return JSON.parse(await bodyText(response));
}
