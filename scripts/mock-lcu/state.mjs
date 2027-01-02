import { initialPerks } from "./perks.mjs";

// 가짜 LCU 의 소환사·랭크 상태와 키 조작에 따른 변화. 서버와 분리한 순수 함수들.

const TIERS = [
  "IRON",
  "BRONZE",
  "SILVER",
  "GOLD",
  "PLATINUM",
  "EMERALD",
  "DIAMOND",
  "MASTER",
  "GRANDMASTER",
  "CHALLENGER",
];
const APEX = new Set(["MASTER", "GRANDMASTER", "CHALLENGER"]);
/** 낮은 단계 → 높은 단계 */
const DIVISIONS = ["IV", "III", "II", "I"];
const WIN_LP = 18;
const LOSS_LP = 16;
const DEMOTE_LP = 75;
const ICONS = [29, 588, 4568, 5367, 6];

const UNRANKED = { tier: "NONE", division: "NA", leaguePoints: 0, wins: 0, losses: 0 };

export function initialState() {
  return {
    summoner: {
      gameName: "바람의검객",
      tagLine: "KR1",
      profileIconId: ICONS[0],
      summonerLevel: 287,
      puuid: "mock-puuid-0000",
    },
    solo: { tier: "EMERALD", division: "II", leaguePoints: 54, wins: 120, losses: 98 },
    /** 배치 전 토글로 숨겨 둔 솔랭 */
    savedSolo: null,
    flex: UNRANKED,
    /** 매칭 수락 창. 없으면 null (GET 은 404) */
    readyCheck: null,
    /** 챔피언 선택 세션. 없으면 null (GET 은 404) */
    champSelect: null,
    /** 지금 큐: "ranked"(솔랭, 협곡) / "aram"(칼바람) / "mayhem"(아수라장). [c]·[a]·[b] 로 바뀐다 */
    queue: "ranked",
    /** [g] 로 게임 중 (gameflow InProgress) */
    inGame: false,
    /** 게임이 막 끝남 (gameflow EndOfGame). LP 는 조금 늦게 바뀐다 */
    endOfGame: false,
    /** 게임 중 [w]/[l] 로 정한 결과. [e] 로 끝낼 때 반영 (없으면 승리) */
    pendingResult: null,
    /** [q] 매칭 찾는 중: 시작 시각(ms). 없으면 null */
    searchStartedAt: null,
    perks: initialPerks(),
  };
}

export function isUnranked(rank) {
  return rank.tier === "NONE";
}

function promote(rank) {
  if (APEX.has(rank.tier)) return rank;
  const divisionIndex = DIVISIONS.indexOf(rank.division);
  if (divisionIndex < DIVISIONS.length - 1) {
    return {
      ...rank,
      division: DIVISIONS[divisionIndex + 1],
      leaguePoints: rank.leaguePoints - 100,
    };
  }
  const nextTier = TIERS[TIERS.indexOf(rank.tier) + 1];
  return {
    ...rank,
    tier: nextTier,
    division: APEX.has(nextTier) ? "I" : "IV",
    leaguePoints: rank.leaguePoints - 100,
  };
}

function demote(rank) {
  const divisionIndex = DIVISIONS.indexOf(rank.division);
  const tierIndex = TIERS.indexOf(rank.tier);
  if (APEX.has(rank.tier) || (tierIndex === 0 && divisionIndex === 0)) {
    return { ...rank, leaguePoints: 0 };
  }
  if (divisionIndex > 0) {
    return { ...rank, division: DIVISIONS[divisionIndex - 1], leaguePoints: DEMOTE_LP };
  }
  return { ...rank, tier: TIERS[tierIndex - 1], division: "I", leaguePoints: DEMOTE_LP };
}

export function win(state) {
  const solo = { ...state.solo, wins: state.solo.wins + 1 };
  if (isUnranked(solo)) return { ...state, solo };
  const raised = { ...solo, leaguePoints: solo.leaguePoints + WIN_LP };
  return { ...state, solo: raised.leaguePoints >= 100 ? promote(raised) : raised };
}

export function lose(state) {
  const solo = { ...state.solo, losses: state.solo.losses + 1 };
  if (isUnranked(solo)) return { ...state, solo };
  const lowered = { ...solo, leaguePoints: solo.leaguePoints - LOSS_LP };
  return { ...state, solo: lowered.leaguePoints < 0 ? demote(lowered) : lowered };
}

/** 게임 중 [w]/[l]: 결과만 정해 두고 LP 는 게임이 끝날 때 */
export function setPendingResult(state, result) {
  return { ...state, pendingResult: result };
}

/** 정해 둔 결과(없으면 승리)를 LP 에 반영 */
export function applyGameResult(state) {
  const next = state.pendingResult === "lose" ? lose(state) : win(state);
  return { ...next, pendingResult: null };
}

export function toggleUnranked(state) {
  if (state.savedSolo) return { ...state, solo: state.savedSolo, savedSolo: null };
  return { ...state, solo: UNRANKED, savedSolo: state.solo };
}

export function nextIcon(state) {
  const index = ICONS.indexOf(state.summoner.profileIconId);
  const profileIconId = ICONS[(index + 1) % ICONS.length];
  return { ...state, summoner: { ...state.summoner, profileIconId } };
}

/** GET /lol-ranked/v1/current-ranked-stats 응답 (Rust models.rs 가 읽는 모양) */
export function rankedStatsBody(state) {
  return { queueMap: { RANKED_SOLO_5x5: state.solo, RANKED_FLEX_SR: state.flex } };
}

export function describeRank(rank) {
  if (isUnranked(rank)) return `배치 전 (${rank.wins}승 ${rank.losses}패)`;
  const division = APEX.has(rank.tier) ? "" : ` ${rank.division}`;
  return `${rank.tier}${division} ${rank.leaguePoints}LP ${rank.wins}승 ${rank.losses}패`;
}

// ── 매칭 수락 창 (실제 LCU 의 상태 이름은 확인 필요) ──

export function startReadyCheck(state) {
  return {
    ...state,
    readyCheck: { state: "InProgress", playerResponse: "None", timer: 0, declinerIds: [] },
  };
}

export function isReadyCheckPending(state) {
  return state.readyCheck?.state === "InProgress" && state.readyCheck.playerResponse === "None";
}

function respond(state, playerResponse) {
  return { ...state, readyCheck: { ...state.readyCheck, playerResponse } };
}

export const acceptReadyCheck = (state) => respond(state, "Accepted");
export const declineReadyCheck = (state) => respond(state, "Declined");

export function everyoneReady(state) {
  return { ...state, readyCheck: { ...state.readyCheck, state: "EveryoneReady" } };
}

/** 10초 안에 응답이 없어 수락 창이 끝남 */
export function expireReadyCheck(state) {
  return { ...state, readyCheck: { ...state.readyCheck, state: "Invalid" } };
}

export function clearReadyCheck(state) {
  return { ...state, readyCheck: null };
}

/** GET /lol-gameflow/v1/gameflow-phase */
export function gameflowPhase(state) {
  if (state.champSelect) return "ChampSelect";
  if (state.inGame) return "InProgress";
  if (state.endOfGame) return "EndOfGame";
  if (state.searchStartedAt !== null && !state.readyCheck) return "Matchmaking";
  if (!state.readyCheck) return "None";
  return state.readyCheck.state === "EveryoneReady" ? "ChampSelect" : "ReadyCheck";
}

const QUEUES = {
  ranked: { id: 420, mapId: 11, gameMode: "CLASSIC", type: "RANKED_SOLO_5x5" },
  aram: { id: 450, mapId: 12, gameMode: "ARAM", type: "ARAM_UNRANKED_5x5" },
  // 증강 칼바람(무작위 총력전: 아수라장). gameMode·type 은 확인 필요
  mayhem: { id: 2400, mapId: 12, gameMode: "KIWI", type: "KIWI" },
};

/** GET /lol-gameflow/v1/session (실제 응답의 일부 필드만. 필드 이름은 확인 필요) */
export function gameflowSession(state) {
  const queue = QUEUES[state.queue] ?? QUEUES.ranked;
  return {
    phase: gameflowPhase(state),
    gameData: { queue },
    map: { id: queue.mapId, gameMode: queue.gameMode },
  };
}

// ── 매칭 찾는 중 (실제 LCU 의 /lol-matchmaking/v1/search 필드는 확인 필요) ──

/** 예상 대기 시간(초) */
const ESTIMATED_QUEUE_SEC = 180;

export function startSearch(state, now) {
  return { ...state, searchStartedAt: now };
}

export function cancelSearch(state) {
  return { ...state, searchStartedAt: null };
}

/** GET /lol-matchmaking/v1/search. 찾는 중이 아니면 null (GET 은 404) */
export function searchBody(state, now) {
  if (state.searchStartedAt === null) return null;
  return {
    searchState: "Searching",
    timeInQueue: Math.max(0, (now - state.searchStartedAt) / 1000),
    estimatedQueueTime: ESTIMATED_QUEUE_SEC,
    isCurrentlyInQueue: true,
  };
}

export function describeReadyCheck(state) {
  if (!state.readyCheck) return "수락 창 없음";
  return `수락 창 ${state.readyCheck.state} / 내 응답 ${state.readyCheck.playerResponse}`;
}
