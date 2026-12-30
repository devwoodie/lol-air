// 가짜 Riot 서버의 고정 데이터. 가상의 계정만 쓰고(실존 인물 이름 금지), 챔피언·아이템·룬·스펠은 실제 id.
import { readFileSync } from "node:fs";
import {
  ROLE_CHAMPIONS,
  ROLE_ITEMS,
  ROLE_KEYSTONES,
  ROLE_SPELLS,
  STYLE_IDS,
  TRINKETS,
} from "../mock-lcu/roster.mjs";

const ROLES = ["top", "jungle", "middle", "bottom", "utility"];
const MATCHES_PER_ACCOUNT = 25;
const MINUTE = 60_000;
const QUEUES = [420, 420, 420, 420, 440, 440, 400, 490, 450];
const NICKNAMES = [
  "새벽감성",
  "미드는내꺼",
  "정글차이",
  "와드박는사람",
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
  "초록사과",
];

/** 이번 패치에 있는 아이템만 (mock-lcu 가 받아 둔 한국어 데이터) */
const AVAILABLE_ITEMS = new Set(
  JSON.parse(readFileSync(new URL("../mock-lcu/data/items.json", import.meta.url), "utf8")).map(
    (item) => item.id,
  ),
);

/** puuid 는 Riot 처럼 78자 (안전한 글자만) */
function fakePuuid(label) {
  return `mock-${label}-`.padEnd(78, "0");
}

export const ACCOUNTS = [
  {
    gameName: "바람의검객",
    tagLine: "KR1",
    profileIconId: 29,
    summonerLevel: 287,
    main: [103, 134, 7],
    role: "middle",
    seed: 101,
    ranks: [
      {
        queueType: "RANKED_SOLO_5x5",
        tier: "EMERALD",
        rank: "II",
        leaguePoints: 54,
        wins: 120,
        losses: 98,
      },
      {
        queueType: "RANKED_FLEX_SR",
        tier: "PLATINUM",
        rank: "I",
        leaguePoints: 12,
        wins: 30,
        losses: 25,
      },
    ],
  },
  {
    gameName: "테스트계정",
    tagLine: "KR2",
    profileIconId: 588,
    summonerLevel: 64,
    main: [222, 51, 145],
    role: "bottom",
    seed: 202,
    // 언랭크
    ranks: [],
  },
  {
    gameName: "초보소환사",
    tagLine: "0915",
    profileIconId: 4568,
    summonerLevel: 31,
    main: [412, 117, 89],
    role: "utility",
    seed: 303,
    ranks: [
      {
        queueType: "RANKED_SOLO_5x5",
        tier: "SILVER",
        rank: "IV",
        leaguePoints: 8,
        wins: 11,
        losses: 14,
      },
    ],
  },
].map((account, index) => ({ ...account, puuid: fakePuuid(`acct${index}`) }));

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

const CS_RATE = { top: 7, jungle: 6, middle: 7.5, bottom: 8, utility: 0.8 };

function participant({ rand, role, teamId, win, remake, minutes, championId, identity }) {
  const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const scale = remake ? 0.1 : 1;
  const pool = ROLE_ITEMS[role].filter((id) => AVAILABLE_ITEMS.has(id));
  const itemCount = remake ? 0 : Math.min(6, Math.max(2, Math.round(minutes / 6)));
  const items = [...pool].sort(() => rand() - 0.5).slice(0, itemCount);
  const slots = [...items, ...Array(6 - items.length).fill(0)];
  const [keystone, primaryStyle] = pick(ROLE_KEYSTONES[role]);
  const [summoner1Id, summoner2Id] = pick(ROLE_SPELLS[role]);
  const support = role === "utility";
  return {
    puuid: identity.puuid,
    riotIdGameName: identity.gameName,
    riotIdTagline: identity.tagLine,
    teamId,
    win,
    gameEndedInEarlySurrender: remake,
    championId,
    champLevel: remake ? int(2, 4) : Math.min(18, Math.round(minutes / 2) + int(0, 3)),
    summoner1Id,
    summoner2Id,
    perks: {
      styles: [
        { description: "primaryStyle", style: primaryStyle, selections: [{ perk: keystone }] },
        {
          description: "subStyle",
          style: pick(STYLE_IDS.filter((id) => id !== primaryStyle)),
          selections: [],
        },
      ],
    },
    item0: slots[0],
    item1: slots[1],
    item2: slots[2],
    item3: slots[3],
    item4: slots[4],
    item5: slots[5],
    item6: support ? 3364 : pick(TRINKETS),
    kills: Math.round(int(0, win ? 14 : 8) * scale),
    deaths: Math.round(int(win ? 0 : 2, win ? 7 : 11) * scale),
    assists: Math.round(int(support ? 6 : 1, win ? 22 : 12) * scale),
    totalMinionsKilled: Math.max(
      0,
      Math.round(minutes * CS_RATE[role] * (role === "jungle" ? 0.15 : 1)),
    ),
    neutralMinionsKilled: role === "jungle" ? Math.round(minutes * 5) : 0,
    goldEarned: Math.round(minutes * (support ? int(250, 320) : int(350, 470))),
    totalDamageDealtToChampions: Math.round(minutes * (support ? int(250, 450) : int(550, 1100))),
    visionScore: Math.round(minutes * (support ? 2.2 : 0.8)),
  };
}

/** 계정의 index 번째 경기 (index 가 작을수록 최근) */
function makeMatch(account, index, now) {
  const rand = random(account.seed * 1000 + index);
  const int = (min, max) => min + Math.floor(rand() * (max - min + 1));
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const queueId = pick(QUEUES);
  const remake = index % 11 === 6;
  const minutes = remake ? 3.2 : int(19, 38) + rand();
  const myTeam = rand() < 0.5 ? 100 : 200;
  const myWin = rand() < 0.55;
  const start = now - (index * 150 + int(20, 90)) * MINUTE;
  const myChampion = pick(account.main);
  const used = new Set([myChampion]);
  const names = [...NICKNAMES].sort(() => rand() - 0.5);
  const participants = [];
  for (const teamId of [100, 200]) {
    const win = !remake && (teamId === myTeam ? myWin : !myWin);
    for (const role of ROLES) {
      const isMe = teamId === myTeam && role === account.role;
      let championId = isMe ? myChampion : pick(ROLE_CHAMPIONS[role]);
      while (!isMe && used.has(championId)) championId = pick(ROLE_CHAMPIONS[role]);
      used.add(championId);
      const identity = isMe
        ? account
        : {
            puuid: fakePuuid(`p${account.seed}-${index}-${participants.length}`),
            gameName: names.pop(),
            tagLine: pick(["KR1", "KR1", "KR2", "0915", "WIND"]),
          };
      participants.push(
        participant({ rand, role, teamId, win, remake, minutes, championId, identity }),
      );
    }
  }
  const matchId = `KR_${7_400_000_000 + account.seed * 100 - index}`;
  return {
    metadata: { dataVersion: "2", matchId, participants: participants.map((p) => p.puuid) },
    info: {
      gameCreation: start - 60_000,
      gameStartTimestamp: start,
      gameEndTimestamp: start + Math.round(minutes * MINUTE),
      gameDuration: Math.round(minutes * 60),
      queueId,
      mapId: queueId === 450 ? 12 : 11,
      gameMode: queueId === 450 ? "ARAM" : "CLASSIC",
      participants,
      teams: [100, 200].map((teamId) => ({
        teamId,
        win: !remake && (teamId === myTeam) === myWin,
        bans: [],
      })),
    },
  };
}

/** 계정별 25판 (최근 것 먼저). 시각만 실행 시점 기준 */
export function buildMatches(now = Date.now()) {
  return new Map(
    ACCOUNTS.map((account) => [
      account.puuid,
      Array.from({ length: MATCHES_PER_ACCOUNT }, (_, index) => makeMatch(account, index, now)),
    ]),
  );
}
