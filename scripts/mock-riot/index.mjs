// 가짜 Riot API 서버. Riot 키 없이 검색 서버(apps/web)를 개발·확인할 때 쓴다. `pnpm mock:riot` 로 실행.
// 검색 서버를 RIOT_API_BASE_OVERRIDE=http://127.0.0.1:<포트> 로 띄우면 모든 Riot 요청이 여기로 온다.
// 키는 X-Riot-Token 헤더가 있는지만 보고 값은 쓰지도 찍지도 않는다.
import { createServer } from "node:http";
import { ACCOUNTS, buildMatches } from "./data.mjs";

const PORT = Number(process.env.MOCK_RIOT_PORT ?? 3901);
const RETRY_AFTER_SEC = 5;

const matches = buildMatches();
const matchById = new Map(
  [...matches.values()].flat().map((match) => [match.metadata.matchId, match]),
);
/** [t] 로 켜면 다음 요청 하나를 429 로 */
let nextRateLimited = false;

const print = (line) => process.stdout.write(`${line}\n`);

function send(response, status, body, headers = {}) {
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(JSON.stringify(body));
}

const notFound = (response) =>
  send(response, 404, { status: { message: "Data not found", status_code: 404 } });

const byPuuid = (puuid) => ACCOUNTS.find((account) => account.puuid === puuid);

const routes = [
  [
    /^\/riot\/account\/v1\/accounts\/by-riot-id\/([^/]+)\/([^/]+)$/,
    (response, [name, tag]) => {
      const gameName = decodeURIComponent(name).toLowerCase();
      const tagLine = decodeURIComponent(tag).toLowerCase();
      const account = ACCOUNTS.find(
        (a) => a.gameName.toLowerCase() === gameName && a.tagLine.toLowerCase() === tagLine,
      );
      if (!account) return notFound(response);
      send(response, 200, {
        puuid: account.puuid,
        gameName: account.gameName,
        tagLine: account.tagLine,
      });
    },
  ],
  [
    /^\/lol\/summoner\/v4\/summoners\/by-puuid\/([^/]+)$/,
    (response, [puuid]) => {
      const account = byPuuid(puuid);
      if (!account) return notFound(response);
      send(response, 200, {
        puuid: account.puuid,
        profileIconId: account.profileIconId,
        revisionDate: Date.now(),
        summonerLevel: account.summonerLevel,
      });
    },
  ],
  [
    /^\/lol\/league\/v4\/entries\/by-puuid\/([^/]+)$/,
    (response, [puuid]) => {
      const account = byPuuid(puuid);
      if (!account) return notFound(response);
      send(
        response,
        200,
        account.ranks.map((rank) => ({ ...rank, puuid, leagueId: "mock" })),
      );
    },
  ],
  [
    /^\/lol\/match\/v5\/matches\/by-puuid\/([^/]+)\/ids$/,
    (response, [puuid], query) => {
      const list = matches.get(puuid);
      if (!list) return notFound(response);
      const start = Number(query.get("start") ?? 0);
      const count = Number(query.get("count") ?? 20);
      send(
        response,
        200,
        list.slice(start, start + count).map((m) => m.metadata.matchId),
      );
    },
  ],
  [
    /^\/lol\/match\/v5\/matches\/([A-Z0-9]+_\d+)$/,
    (response, [matchId]) => {
      const match = matchById.get(matchId);
      if (!match) return notFound(response);
      send(response, 200, match);
    },
  ],
];

const server = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const finish = (status) => print(`${request.method} ${url.pathname} → ${status}`);
  if (!request.headers["x-riot-token"]) {
    send(response, 401, { status: { message: "Unauthorized", status_code: 401 } });
    return finish(401);
  }
  if (nextRateLimited) {
    nextRateLimited = false;
    send(
      response,
      429,
      { status: { message: "Rate limit exceeded", status_code: 429 } },
      {
        "Retry-After": String(RETRY_AFTER_SEC),
      },
    );
    return finish(429);
  }
  for (const [pattern, handle] of routes) {
    const match = request.method === "GET" ? pattern.exec(url.pathname) : null;
    if (!match) continue;
    handle(response, match.slice(1), url.searchParams);
    return finish(response.statusCode);
  }
  notFound(response);
  finish(404);
});

function shutdown() {
  server.close();
  print("종료했습니다.");
  process.exit(0);
}

server.listen(PORT, "127.0.0.1", () => {
  const { port } = server.address();
  print("가짜 Riot 서버가 켜졌습니다.");
  print(`  주소  http://127.0.0.1:${port}`);
  print(`  검색 서버: RIOT_API_BASE_OVERRIDE=http://127.0.0.1:${port} pnpm dev:web`);
  print(`  계정  ${ACCOUNTS.map((a) => `${a.gameName}#${a.tagLine}`).join(" · ")} (각 25판)`);
  print("키: [t] 다음 요청 하나를 429(Retry-After 5초)로  [q] 종료");
});

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
if (process.stdin.isTTY) process.stdin.setRawMode(true);
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  for (const key of chunk) {
    if (key === "q" || key === "\u0003") shutdown();
    if (key.toLowerCase() === "t") {
      nextRateLimited = true;
      print("다음 요청 하나를 429 로 돌려줍니다.");
    }
  }
});
