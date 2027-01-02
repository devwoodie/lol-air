// 가짜 최근 전적. 고정 시드라 매번 같은 경기(시각만 지금 기준)가 나온다.
import {
  ROLE_CHAMPIONS,
  ROLE_ITEMS,
  ROLE_KEYSTONES,
  ROLE_SPELLS,
  STYLE_IDS,
  TRINKETS,
} from "./roster.mjs";

const ROLES = ["top", "jungle", "middle", "bottom", "utility"];
const MINUTE = 60_000;
const FIRST_GAME_ID = 7_412_000_000;
const SEED = 20261230;

/** 큐 (대부분 솔로 랭크) */
const QUEUES = [420, 420, 420, 420, 440, 440, 400, 490, 450, 2400];

const NICKNAMES = [
  "새벽감성",
  "미드는내꺼",
  "정글차이",
  "와드박는사람",
  "Faker팬",
  "한타장인",
  "도란링",
  "칼바람러",
  "Lucky Shot",
  "버스기사",
  "늦은밤협곡",
  "cs는거들뿐",
  "점멸D",
  "용용죽겠지",
  "탑신병자",
  "Silent Wind",
];

/** mulberry32 */
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTools(rand) {
  const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const shuffle = (list) => [...list].sort(() => rand() - 0.5);
  return { int, pick, shuffle };
}

/** 포지션별 분당 CS (미니언, 정글 몬스터) */
const CS_RATE = {
  top: [7, 0.4],
  jungle: [0.8, 5.5],
  middle: [7.5, 0.3],
  bottom: [8, 0.3],
  utility: [0.8, 0],
};

function stats({ role, win, minutes, remake, availableItems, tools }) {
  const { int, pick, shuffle } = tools;
  const [laneRate, jungleRate] = CS_RATE[role];
  const scale = remake ? 0.1 : 1;
  const itemCount = remake ? 0 : Math.min(6, Math.max(2, Math.round(minutes / 6)));
  const pool = ROLE_ITEMS[role].filter((id) => availableItems.has(id));
  const items = shuffle(pool).slice(0, itemCount);
  const slots = [...items, ...Array(6 - items.length).fill(0)];
  const [keystone, primaryStyle] = pick(ROLE_KEYSTONES[role]);
  const trinket = role === "utility" ? 3364 : pick(TRINKETS);
  return {
    win,
    gameEndedInEarlySurrender: remake,
    kills: Math.round(int(0, win ? 14 : 8) * scale),
    deaths: Math.round(int(win ? 0 : 2, win ? 7 : 11) * scale),
    assists: Math.round(int(role === "utility" ? 6 : 1, win ? 22 : 12) * scale),
    totalMinionsKilled: Math.max(0, Math.round(minutes * laneRate + int(-10, 10) * scale)),
    neutralMinionsKilled: Math.round(minutes * jungleRate),
    champLevel: remake ? int(2, 4) : Math.min(18, Math.round(minutes / 2) + int(0, 3)),
    totalDamageDealtToChampions: Math.round(
      minutes * (role === "utility" ? int(250, 450) : int(550, 1100)),
    ),
    goldEarned: Math.round(minutes * (role === "utility" ? int(250, 320) : int(350, 470))),
    visionScore: Math.round(minutes * (role === "utility" ? 2.2 : role === "jungle" ? 1.2 : 0.7)),
    wardsPlaced: Math.round(minutes * (role === "utility" ? 1.4 : 0.4)),
    item0: slots[0],
    item1: slots[1],
    item2: slots[2],
    item3: slots[3],
    item4: slots[4],
    item5: slots[5],
    item6: availableItems.has(trinket) ? trinket : 0,
    perk0: keystone,
    perkPrimaryStyle: primaryStyle,
    perkSubStyle: pick(STYLE_IDS.filter((id) => id !== primaryStyle)),
  };
}

function identity(participantId, player) {
  return { participantId, player };
}

/**
 * index 번째 경기(10명). me 는 미드, index 가 작을수록 최근([m] 으로 더한 경기는 음수).
 * @param {{ index: number, now: number, me: { gameName: string, tagLine: string, puuid: string }, availableItems: Set<number>, createdAt?: number }} options
 */
export function makeGame({ index, now, me, availableItems, createdAt: at }) {
  const rand = random(SEED + index * 7919);
  const tools = makeTools(rand);
  const { int, pick, shuffle } = tools;
  const queueId = pick(QUEUES);
  const remake = index % 9 === 4;
  const minutes = remake ? 3.2 : int(19, 38) + rand();
  const myTeam = rand() < 0.5 ? 100 : 200;
  const myWin = rand() < 0.58;
  const createdAt = at ?? now - (index * 140 + int(20, 90)) * MINUTE;
  const nicknames = shuffle(NICKNAMES);
  // 내 챔피언(아리·신드라 위주)을 먼저 정해 다른 사람이 가져가지 않게
  const myChampion = pick([103, 103, 134, 134, 7, 61]);
  const used = new Set([myChampion]);

  const participants = [];
  const identities = [];
  let participantId = 1;
  for (const teamId of [100, 200]) {
    const win = !remake && (teamId === myTeam ? myWin : !myWin);
    for (const role of ROLES) {
      const isMe = teamId === myTeam && role === "middle";
      let championId = isMe ? myChampion : pick(ROLE_CHAMPIONS[role]);
      while (!isMe && used.has(championId)) championId = pick(ROLE_CHAMPIONS[role]);
      used.add(championId);
      const [spell1Id, spell2Id] = pick(ROLE_SPELLS[role]);
      participants.push({
        participantId,
        teamId,
        championId,
        spell1Id,
        spell2Id,
        stats: stats({ role, win, minutes, remake, availableItems, tools }),
        timeline: { lane: role.toUpperCase(), role: "SOLO" },
      });
      const nickname = nicknames.pop();
      // 다른 사람 중 일부는 예전 모양(summonerName 만)으로 준다
      const player = isMe
        ? { ...me, summonerName: "" }
        : rand() < 0.2
          ? { summonerName: nickname, puuid: `mock-puuid-${index}-${participantId}` }
          : {
              gameName: nickname,
              tagLine: pick(["KR1", "KR1", "KR2", "0915", "WIND"]),
              summonerName: "",
              puuid: `mock-puuid-${index}-${participantId}`,
            };
      identities.push(identity(participantId, player));
      participantId += 1;
    }
  }

  return {
    gameId: FIRST_GAME_ID - index,
    gameCreation: createdAt,
    gameDuration: Math.round(minutes * 60),
    queueId,
    gameMode: { 450: "ARAM", 2400: "KIWI" }[queueId] ?? "CLASSIC",
    mapId: queueId === 450 || queueId === 2400 ? 12 : 11,
    participants,
    participantIdentities: identities,
    teams: [100, 200].map((teamId) => ({
      teamId,
      win: remake ? "Fail" : (teamId === myTeam) === myWin ? "Win" : "Fail",
    })),
  };
}

/** 목록용: 참가자는 나 하나만 (실제 응답이 그렇다고 알려짐, 확인 필요) */
export function listEntry(game, puuid) {
  const mine = game.participantIdentities.find((i) => i.player.puuid === puuid);
  return {
    ...game,
    participants: game.participants.filter((p) => p.participantId === mine?.participantId),
    participantIdentities: mine ? [mine] : [],
  };
}

/** GET /lol-match-history/v1/products/lol/current-summoner/matches 응답 */
export function matchListBody(games, puuid, begIndex = 0, endIndex = 19) {
  const slice = games.slice(begIndex, endIndex + 1).map((game) => listEntry(game, puuid));
  return {
    accountId: 0,
    platformId: "KR",
    games: { gameBeginDate: "", gameCount: slice.length, gameIndexBegin: begIndex, games: slice },
  };
}
