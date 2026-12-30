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
    /** [g] 로 게임 중 (gameflow InProgress) */
    inGame: false,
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
  if (!state.readyCheck) return "None";
  return state.readyCheck.state === "EveryoneReady" ? "ChampSelect" : "ReadyCheck";
}

export function describeReadyCheck(state) {
  if (!state.readyCheck) return "수락 창 없음";
  return `수락 창 ${state.readyCheck.state} / 내 응답 ${state.readyCheck.playerResponse}`;
}
