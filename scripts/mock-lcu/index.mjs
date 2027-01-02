// 가짜 롤 클라이언트(mock LCU). `pnpm mock:lcu` 로 실행한다. 롤 없이 데스크톱 앱 화면을 확인할 때 쓴다.
// 데스크톱 앱 디버그 빌드는 OS 임시 폴더의 lol-air-mock/lockfile 을 먼저 본다.
import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  cycleSpells,
  hoverNextChampion,
  lockNextChampion,
  myChampionId,
  mySpells,
  setMySelection,
  startAramChampSelect,
  startChampSelect,
} from "./champ-select.mjs";
import {
  CHAMPIONS,
  ITEMS,
  PERKS,
  championDetails,
  SUMMONER_SPELLS,
  perkStylesBody,
  recommendedPages,
  spellName,
} from "./data.mjs";
import {
  ACCEPT_PATH,
  CHAMP_SELECT_SESSION_PATH,
  CURRENT_CHAMPION_PATH,
  CURRENT_PAGE_PATH,
  GAME_DATA_PATH,
  GAMEFLOW_PHASE_PATH,
  GAMEFLOW_SESSION_PATH,
  QUEUE_SEARCH_PATH,
  GAME_VERSION_PATH,
  MATCH_GAME_PATH,
  MATCH_LIST_PATH,
  MY_SELECTION_PATH,
  PERK_INVENTORY_PATH,
  PERK_PAGES_PATH,
  RANKED_PATH,
  READY_CHECK_PATH,
  SUMMONER_PATH,
} from "./paths.mjs";
import {
  createPage,
  describePerks,
  inventory,
  pagesView,
  setCurrentPage,
  toggleFull,
  updatePage,
} from "./perks.mjs";
import { makeGame, matchListBody } from "./matches.mjs";
import { openServer } from "./server.mjs";
import {
  acceptReadyCheck,
  clearReadyCheck,
  declineReadyCheck,
  describeRank,
  describeReadyCheck,
  everyoneReady,
  expireReadyCheck,
  gameflowPhase,
  gameflowSession,
  applyGameResult,
  cancelSearch,
  searchBody,
  setPendingResult,
  startSearch,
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

/** 게임이 끝나고 LP 가 바뀌기까지 (실제로도 늦게 갱신될 수 있다), EndOfGame 이 끝나기까지 */
const LP_UPDATE_DELAY_MS = 5_000;
const END_OF_GAME_MS = 8_000;
/** 매칭 찾는 중 search 이벤트 간격 (실제 클라이언트처럼 매초) */
const SEARCH_TICK_MS = 1_000;

/** 수락 창 시간 */
const READY_CHECK_TIMEOUT_MS = 10_000;
const EVERYONE_READY_MS = 1_000;
const RESET_AFTER_MS = 3_000;

let state = initialState();

/** 가짜 최근 전적 (최근 것 먼저). [m] 으로 하나씩 앞에 더한다. [d] 로 끊어도 남긴다 */
const ITEM_IDS = new Set(ITEMS.map((item) => item.id));
const STARTED_AT = Date.now();
const RECENT_GAMES = 20;
let games = Array.from({ length: RECENT_GAMES }, (_, index) =>
  makeGame({ index, now: STARTED_AT, me: state.summoner, availableItems: ITEM_IDS }),
);
let addedGames = 0;
let server = null;
let busy = false;
/** [q] 매칭 찾는 중 매초 이벤트 */
let searchTicker = null;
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

/** 룬 페이지 요청 결과를 상태에 반영하고 한 줄 찍는다 */
function changePerks(result, label) {
  state = { ...state, perks: result.perks };
  const ok = result.status < 300;
  print(`${label} → ${ok ? describePerks(state.perks) : `거절 (${result.body?.message})`}`);
  return { status: result.status, body: result.body };
}

const escape = (path) => path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const exact = (path) => new RegExp(`^${escape(path)}$`);
const notFound = (message) => ({ status: 404, body: { message } });

const routes = [
  ["GET", exact(SUMMONER_PATH), () => ok(state.summoner)],
  ["GET", exact(RANKED_PATH), () => ok(rankedStatsBody(state))],
  [
    "GET",
    exact(READY_CHECK_PATH),
    () =>
      state.readyCheck ? ok(state.readyCheck) : notFound("Not attached to a matchmaking queue."),
  ],
  ["POST", exact(ACCEPT_PATH), acceptByApp],
  ["GET", exact(GAMEFLOW_PHASE_PATH), () => ok(gameflowPhase(state))],
  ["GET", exact(GAMEFLOW_SESSION_PATH), () => ok(gameflowSession(state))],
  [
    "GET",
    exact(QUEUE_SEARCH_PATH),
    () => {
      const body = searchBody(state, Date.now());
      return body ? ok(body) : notFound("Not searching");
    },
  ],
  // 실제 클라이언트 응답 모양(문자열)은 확인 필요
  ["GET", exact(GAME_VERSION_PATH), () => ok("16.24.735.1234")],
  [
    "GET",
    exact(CHAMP_SELECT_SESSION_PATH),
    () => (state.champSelect ? ok(state.champSelect) : notFound("No active delegate")),
  ],
  [
    "GET",
    exact(CURRENT_CHAMPION_PATH),
    () =>
      state.champSelect ? ok(myChampionId(state.champSelect)) : notFound("No active delegate"),
  ],
  [
    "GET",
    /^\/lol-perks\/v1\/recommended-pages\/champion\/(\d+)\/position\/([a-z]*)\/map\/(\d+)$/,
    ({ params: [championId, position, mapId] }) =>
      ok(recommendedPages(Number(championId), position, Number(mapId))),
  ],
  ["GET", exact(`${GAME_DATA_PATH}/perks.json`), () => ok(PERKS)],
  ["GET", exact(`${GAME_DATA_PATH}/perkstyles.json`), () => ok(perkStylesBody())],
  ["GET", exact(`${GAME_DATA_PATH}/champion-summary.json`), () => ok(CHAMPIONS)],
  ["GET", exact(`${GAME_DATA_PATH}/items.json`), () => ok(ITEMS)],
  [
    "GET",
    /^\/lol-game-data\/assets\/v1\/champions\/(\d+)\.json$/,
    ({ params: [id] }) => {
      const champion = championDetails(Number(id));
      return champion ? ok(champion) : notFound("champion not found");
    },
  ],
  ["GET", exact(`${GAME_DATA_PATH}/summoner-spells.json`), () => ok(SUMMONER_SPELLS)],
  // 쿼리(begIndex·endIndex)는 보지 않고 최근 20판
  ["GET", exact(MATCH_LIST_PATH), () => ok(matchListBody(games, state.summoner.puuid))],
  [
    "GET",
    new RegExp(`^${escape(MATCH_GAME_PATH)}/(\\d+)$`),
    ({ params: [id] }) => {
      const game = games.find((g) => g.gameId === Number(id));
      return game ? ok(game) : notFound("game not found");
    },
  ],
  [
    "PATCH",
    exact(MY_SELECTION_PATH),
    ({ body }) => {
      if (!state.champSelect) return notFound("No active delegate");
      changeSpells(setMySelection(state.champSelect, body), "앱이");
      return { status: 204 };
    },
  ],
  ["GET", exact(PERK_PAGES_PATH), () => ok(pagesView(state.perks))],
  ["GET", exact(PERK_INVENTORY_PATH), () => ok(inventory(state.perks))],
  [
    "POST",
    exact(PERK_PAGES_PATH),
    ({ body }) => changePerks(createPage(state.perks, body), `${body?.name ?? "?"} 페이지 만듦`),
  ],
  [
    "PUT",
    /^\/lol-perks\/v1\/pages\/(\d+)$/,
    ({ params: [id], body }) =>
      changePerks(updatePage(state.perks, Number(id), body), `${body?.name ?? "?"} 페이지 고침`),
  ],
  [
    "PUT",
    exact(CURRENT_PAGE_PATH),
    ({ body }) => changePerks(setCurrentPage(state.perks, Number(body)), "현재 페이지 지정"),
  ],
];

async function start() {
  server = await openServer(routes);
  await mkdir(LOCKFILE_DIR, { recursive: true });
  await writeFile(LOCKFILE, `LeagueClient:${process.pid}:${server.port}:${server.token}:https`);
}

async function stop() {
  const current = server;
  server = null;
  cancelTimers();
  state = { ...clearReadyCheck(state), champSelect: null, inGame: false };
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
  print("키: [w] 승리 +18LP  [l] 패배 -16LP (게임 중이면 결과만 정하고 [e] 로 끝낼 때 반영)");
  print("    [u] 솔랭 배치 전 토글  [i] 프로필 아이콘 바꾸기");
  print("    [q] 매칭 시작/취소(찾는 중 시간이 매초 늘어남)");
  print("    [r] 게임 잡힘(10초 안에 수락 안 하면 만료)  [x] 클라이언트에서 직접 거절");
  print(
    "    [c] 챔피언 선택 시작(미드)  [h] 눌러만 두기  [p] 내 챔피언 확정(아리 ↔ 신드라)  [e] 챔피언 선택 끝 / 게임 끝",
  );
  print(
    "    [a] 칼바람 챔피언 선택 시작(아리로 바로 정해짐, 맵 12)  [b] 아수라장(증강 칼바람)으로 시작",
  );
  print("    [g] 게임 시작(챔피언 선택 중이면 끝내고 게임 중으로)");
  print("    [s] 내 스펠 바꾸기(사람이 클라이언트에서 바꾼 것처럼)  [f] 룬 페이지 칸 가득 토글");
  print("    [m] 새 경기 하나 추가(게임이 끝난 것처럼, 앱 전적 목록 갱신 확인용)");
  print("    [d] 연결 끊기/다시 켜기  Ctrl+C 종료");
}

function update(next, uri, body, label) {
  state = next;
  server?.publish(uri, body(state));
  print(`${label} → ${uri === SUMMONER_PATH ? summary()[0] : summary()[1]}`);
}

/** [q] 매칭 시작 / 취소 */
function toggleSearch() {
  if (state.searchStartedAt !== null) {
    stopSearch("매칭 취소");
    return;
  }
  if (state.champSelect || state.inGame)
    return print("챔피언 선택·게임 중에는 매칭을 시작할 수 없습니다.");
  state = startSearch(state, Date.now());
  server?.publish(QUEUE_SEARCH_PATH, searchBody(state, Date.now()), "Create");
  server?.publish(GAMEFLOW_PHASE_PATH, gameflowPhase(state));
  searchTicker = setInterval(
    () => server?.publish(QUEUE_SEARCH_PATH, searchBody(state, Date.now()), "Update"),
    SEARCH_TICK_MS,
  );
  print("매칭 시작 → 찾는 중 (예상 3:00). [q] 로 취소, [r] 로 게임 잡힘");
}

function stopSearch(label) {
  if (state.searchStartedAt === null) return;
  clearInterval(searchTicker);
  searchTicker = null;
  state = cancelSearch(state);
  server?.publish(QUEUE_SEARCH_PATH, null, "Delete");
  server?.publish(GAMEFLOW_PHASE_PATH, gameflowPhase(state));
  print(`${label} → 찾는 중 아님`);
}

function matchFound() {
  if (state.readyCheck) {
    print(`이미 수락 창이 있습니다 (${describeReadyCheck(state)})`);
    return;
  }
  stopSearch("게임 잡힘");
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

/** 챔피언 선택이 바뀌면 세션과 gameflow-phase 를 보낸다 */
function setChampSelect(next, eventType, label) {
  state = { ...state, champSelect: next };
  server?.publish(CHAMP_SELECT_SESSION_PATH, next, eventType);
  server?.publish(GAMEFLOW_PHASE_PATH, gameflowPhase(state));
  const champion = CHAMPIONS.find((c) => c.id === myChampionId(next));
  print(
    `${label} → ${next ? `내 챔피언 ${champion ? champion.name : "없음"}` : "챔피언 선택 없음"}`,
  );
}

/** 스펠이 바뀌면 세션 Update 를 보내고 한 줄 찍는다 */
function changeSpells(next, who) {
  state = { ...state, champSelect: next };
  server?.publish(CHAMP_SELECT_SESSION_PATH, next, "Update");
  const [d, f] = mySpells(next);
  print(`스펠 바뀜(${who}): D ${spellName(d)} / F ${spellName(f)}`);
}

/** 게임 단계만 바꾸고 알린다 */
function setInGame(inGame, label) {
  state = { ...state, inGame };
  server?.publish(GAMEFLOW_PHASE_PATH, gameflowPhase(state));
  print(`${label} → 게임 단계 ${gameflowPhase(state)}`);
}

function champSelectAction(key) {
  if (key === "c") {
    if (state.champSelect) return print("이미 챔피언 선택 중입니다. [e] 로 끝내세요.");
    if (state.inGame) setInGame(false, "게임 끝");
    state = { ...state, queue: "ranked" };
    return setChampSelect(startChampSelect(), "Create", "챔피언 선택 시작(미드)");
  }
  if (key === "a" || key === "b") {
    if (state.champSelect) return print("이미 챔피언 선택 중입니다. [e] 로 끝내세요.");
    if (state.inGame) setInGame(false, "게임 끝");
    const mayhem = key === "b";
    state = { ...state, queue: mayhem ? "mayhem" : "aram" };
    const label = `${mayhem ? "아수라장" : "칼바람"} 챔피언 선택 시작`;
    return setChampSelect(startAramChampSelect(), "Create", label);
  }
  if (key === "g") {
    // 챔피언 선택 중이면 끝내고 게임 시작
    if (state.champSelect) setChampSelect(null, "Delete", "챔피언 선택 끝");
    if (state.inGame) return print("이미 게임 중입니다. [e] 로 게임을 끝내세요.");
    return setInGame(true, "게임 시작");
  }
  if (key === "e" && !state.champSelect && state.inGame) return endGame();
  if (!state.champSelect) return print("챔피언 선택 중이 아닙니다. [c] 로 시작하세요.");
  if (key === "h")
    return setChampSelect(hoverNextChampion(state.champSelect), "Update", "눌러만 둠");
  if (key === "p")
    return setChampSelect(lockNextChampion(state.champSelect), "Update", "챔피언 확정");
  if (key === "s") return changeSpells(cycleSpells(state.champSelect), "사람이 클라이언트에서");
  return setChampSelect(null, "Delete", "챔피언 선택 끝");
}

/** [e] 게임 끝: EndOfGame → 조금 뒤 정해 둔 결과(없으면 승리)를 LP 에 반영 → 다시 None */
function endGame() {
  state = { ...state, inGame: false, endOfGame: true };
  server?.publish(GAMEFLOW_PHASE_PATH, gameflowPhase(state));
  const result = state.pendingResult === "lose" ? "패배" : "승리";
  print(`게임 끝 → EndOfGame. ${LP_UPDATE_DELAY_MS / 1000}초 뒤 ${result} LP 반영`);
  setTimeout(() => {
    state = applyGameResult(state);
    server?.publish(RANKED_PATH, rankedStatsBody(state));
    print(`LP 반영(${result}) → ${summary()[1]}`);
  }, LP_UPDATE_DELAY_MS);
  setTimeout(() => {
    state = { ...state, endOfGame: false };
    server?.publish(GAMEFLOW_PHASE_PATH, gameflowPhase(state));
    print(`게임 끝 화면 닫힘 → 게임 단계 ${gameflowPhase(state)}`);
  }, END_OF_GAME_MS);
}

/** [w]/[l] 게임 중이면 결과만 정하고, 아니면 바로 LP 반영 */
function result(kind) {
  if (state.inGame) {
    state = setPendingResult(state, kind);
    print(`게임 결과를 ${kind === "win" ? "승리" : "패배"}로 정함 → [e] 로 게임을 끝내면 LP 반영`);
    return;
  }
  if (kind === "win") update(win(state), RANKED_PATH, rankedStatsBody, "승리");
  else update(lose(state), RANKED_PATH, rankedStatsBody, "패배");
}

/** [m] 방금 끝난 경기 하나를 더하고, 게임이 끝난 것처럼 알린다 */
function addMatch() {
  addedGames += 1;
  const game = makeGame({
    index: -addedGames,
    now: Date.now(),
    createdAt: Date.now() - 30 * 60_000,
    me: state.summoner,
    availableItems: ITEM_IDS,
  });
  games = [game, ...games];
  if (state.inGame) state = { ...state, inGame: false };
  server?.publish(GAMEFLOW_PHASE_PATH, "EndOfGame");
  server?.publish(MATCH_LIST_PATH, matchListBody(games, state.summoner.puuid), "Update");
  server?.publish(GAMEFLOW_PHASE_PATH, gameflowPhase(state));
  const mine = game.participantIdentities.find((i) => i.player.puuid === state.summoner.puuid);
  const me = game.participants.find((p) => p.participantId === mine?.participantId);
  const champion = CHAMPIONS.find((c) => c.id === me?.championId)?.name ?? me?.championId;
  print(
    `새 경기 → ${champion} ${me?.stats.win ? "승리" : "패배"} (gameId ${game.gameId}, 전적 ${games.length}판)`,
  );
}

const ACTIONS = {
  w: () => result("win"),
  l: () => result("lose"),
  q: toggleSearch,
  u: () => update(toggleUnranked(state), RANKED_PATH, rankedStatsBody, "배치 전 토글"),
  i: () => update(nextIcon(state), SUMMONER_PATH, (s) => s.summoner, "아이콘"),
  r: matchFound,
  x: declineByUser,
  c: () => champSelectAction("c"),
  a: () => champSelectAction("a"),
  b: () => champSelectAction("b"),
  h: () => champSelectAction("h"),
  p: () => champSelectAction("p"),
  e: () => champSelectAction("e"),
  s: () => champSelectAction("s"),
  g: () => champSelectAction("g"),
  m: addMatch,
  f: () => {
    state = { ...state, perks: toggleFull(state.perks) };
    print(`칸 가득 토글 → ${describePerks(state.perks)}`);
  },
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
  if (key === "\u0003") return shutdown();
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
