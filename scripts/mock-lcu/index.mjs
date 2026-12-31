// 가짜 롤 클라이언트(mock LCU). `pnpm mock:lcu` 로 실행한다. 롤 없이 데스크톱 앱 화면을 확인할 때 쓴다.
// 데스크톱 앱 디버그 빌드는 OS 임시 폴더의 lol-air-mock/lockfile 을 먼저 본다.
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  ACCEPT_PATH,
  GAMEFLOW_PHASE_PATH,
  RANKED_PATH,
  READY_CHECK_PATH,
  SUMMONER_PATH,
  openServer,
} from "./server.mjs";
import {
  acceptReadyCheck,
  clearReadyCheck,
  declineReadyCheck,
  describeRank,
  describeReadyCheck,
  everyoneReady,
  expireReadyCheck,
  gameflowPhase,
  initialState,
  isReadyCheckPending,
  lose,
  nextIcon,
  rankedStatsBody,
  startReadyCheck,
  toggleUnranked,
  win,
} from "./state.mjs";

const LOCKFILE_DIR = join(tmpdir(), "lol-air-mock");
const LOCKFILE = join(LOCKFILE_DIR, "lockfile");

/** 수락 창 시간 */
const READY_CHECK_TIMEOUT_MS = 10_000;
const EVERYONE_READY_MS = 1_000;
const RESET_AFTER_MS = 3_000;

let state = initialState();
let server = null;
let busy = false;
const timers = new Set();

const print = (line) => process.stdout.write(`${line}\n`);
const ok = (body) => ({ status: 200, body });

function later(ms, task) {
  const timer = setTimeout(() => {
    timers.delete(timer);
    task();
  }, ms);
  timers.add(timer);
}

function cancelTimers() {
  timers.forEach((timer) => clearTimeout(timer));
  timers.clear();
}

/** 수락 창이 바뀌면 웹소켓으로 ready-check 와 gameflow-phase 를 보낸다 */
function setReadyCheck(next, label) {
  state = next;
  if (state.readyCheck) server?.publish(READY_CHECK_PATH, state.readyCheck);
  else server?.publish(READY_CHECK_PATH, null, "Delete");
  server?.publish(GAMEFLOW_PHASE_PATH, gameflowPhase(state));
  print(`${label} → ${describeReadyCheck(state)}`);
}

function resetReadyCheckLater(ms) {
  later(ms, () => setReadyCheck(clearReadyCheck(state), "초기화"));
}

function acceptByApp() {
  if (!isReadyCheckPending(state)) {
    return { status: 404, body: { message: "No pending ready check" } };
  }
  cancelTimers();
  setReadyCheck(acceptReadyCheck(state), "앱이 수락(POST accept)");
  later(EVERYONE_READY_MS, () => {
    setReadyCheck(everyoneReady(state), "모두 수락");
    resetReadyCheckLater(RESET_AFTER_MS);
  });
  return { status: 204 };
}

const routes = {
  [`GET ${SUMMONER_PATH}`]: () => ok(state.summoner),
  [`GET ${RANKED_PATH}`]: () => ok(rankedStatsBody(state)),
  [`GET ${READY_CHECK_PATH}`]: () =>
    state.readyCheck
      ? ok(state.readyCheck)
      : { status: 404, body: { message: "Not attached to a matchmaking queue." } },
  [`POST ${ACCEPT_PATH}`]: acceptByApp,
  [`GET ${GAMEFLOW_PHASE_PATH}`]: () => ok(gameflowPhase(state)),
};

async function start() {
  server = await openServer(routes);
  await mkdir(LOCKFILE_DIR, { recursive: true });
  await writeFile(LOCKFILE, `LeagueClient:${process.pid}:${server.port}:${server.token}:https`);
}

async function stop() {
  const current = server;
  server = null;
  cancelTimers();
  state = clearReadyCheck(state);
  await rm(LOCKFILE, { force: true });
  if (current) await current.close();
}

function summary() {
  const { gameName, tagLine, profileIconId, summonerLevel } = state.summoner;
  return [
    `소환사  ${gameName} #${tagLine}  레벨 ${summonerLevel}  아이콘 ${profileIconId}`,
    `솔로    ${describeRank(state.solo)}`,
    `자유    ${describeRank(state.flex)}`,
  ];
}

function printUsage() {
  print("가짜 롤 클라이언트(mock LCU)가 켜졌습니다.");
  print(`  주소     https://127.0.0.1:${server.port}`);
  print(`  lockfile ${LOCKFILE}`);
  print("다른 터미널에서 `pnpm dev:desktop` 을 실행하면 2초 안에 연결됩니다.");
  print("");
  summary().forEach((line) => print(`  ${line}`));
  print("");
  print("키: [w] 승리 +18LP  [l] 패배 -16LP  [u] 솔랭 배치 전 토글  [i] 프로필 아이콘 바꾸기");
  print("    [r] 게임 잡힘(10초 안에 수락 안 하면 만료)  [x] 클라이언트에서 직접 거절");
  print("    [d] 연결 끊기/다시 켜기  [q] 종료");
}

function update(next, uri, body, label) {
  state = next;
  server?.publish(uri, body(state));
  print(`${label} → ${uri === SUMMONER_PATH ? summary()[0] : summary()[1]}`);
}

function matchFound() {
  if (state.readyCheck) {
    print(`이미 수락 창이 있습니다 (${describeReadyCheck(state)})`);
    return;
  }
  setReadyCheck(startReadyCheck(state), "게임 잡힘");
  later(READY_CHECK_TIMEOUT_MS, () => {
    if (!isReadyCheckPending(state)) return;
    setReadyCheck(expireReadyCheck(state), "10초 동안 수락 안 함, 만료");
    resetReadyCheckLater(RESET_AFTER_MS);
  });
}

function declineByUser() {
  if (!isReadyCheckPending(state)) {
    print("거절할 수락 창이 없습니다. [r] 로 먼저 게임을 잡으세요.");
    return;
  }
  cancelTimers();
  setReadyCheck(declineReadyCheck(state), "직접 거절");
  resetReadyCheckLater(RESET_AFTER_MS);
}

const ACTIONS = {
  w: () => update(win(state), RANKED_PATH, rankedStatsBody, "승리"),
  l: () => update(lose(state), RANKED_PATH, rankedStatsBody, "패배"),
  u: () => update(toggleUnranked(state), RANKED_PATH, rankedStatsBody, "배치 전 토글"),
  i: () => update(nextIcon(state), SUMMONER_PATH, (s) => s.summoner, "아이콘"),
  r: matchFound,
  x: declineByUser,
  d: async () => {
    if (server) {
      await stop();
      print("연결 끊김 → 서버를 닫고 lockfile 을 지웠습니다. [d] 로 다시 켭니다.");
    } else {
      await start();
      print(`다시 켬 → https://127.0.0.1:${server.port} (새 토큰)`);
    }
  },
};

async function shutdown() {
  await stop();
  print("종료했습니다. lockfile 을 지웠습니다.");
  process.exit(0);
}

async function handleKey(key) {
  if (key === "q" || key === "\u0003") return shutdown();
  const action = ACTIONS[key.toLowerCase()];
  if (!action) return;
  if (!server && key.toLowerCase() !== "d") {
    print("연결이 끊긴 상태입니다. [d] 로 다시 켜세요.");
    return;
  }
  if (busy) return;
  busy = true;
  try {
    await action();
  } finally {
    busy = false;
  }
}

async function main() {
  await start();
  printUsage();
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    for (const key of chunk) void handleKey(key);
  });
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

main().catch(async (error) => {
  process.stderr.write(
    `mock LCU 실행 실패: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  await rm(LOCKFILE, { force: true });
  process.exit(1);
});
