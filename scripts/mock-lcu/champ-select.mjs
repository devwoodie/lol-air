// 가짜 챔피언 선택 세션. 순수 함수만.

const MY_CELL = 2;
const ARI = 103;
const SYNDRA = 134;

const FLASH = 4;
const IGNITE = 14;

const OTHERS = [
  {
    cellId: 0,
    championId: 157,
    championPickIntent: 0,
    assignedPosition: "top",
    spell1Id: 4,
    spell2Id: 12,
  },
  {
    cellId: 1,
    championId: 64,
    championPickIntent: 0,
    assignedPosition: "jungle",
    spell1Id: 11,
    spell2Id: 4,
  },
  {
    cellId: 3,
    championId: 0,
    championPickIntent: 222,
    assignedPosition: "bottom",
    spell1Id: 7,
    spell2Id: 4,
  },
  {
    cellId: 4,
    championId: 0,
    championPickIntent: 0,
    assignedPosition: "utility",
    spell1Id: 3,
    spell2Id: 4,
  },
];

/** [s] 로 돌아가며 바꾸는 (D, F) */
const SPELL_CYCLE = [
  [IGNITE, FLASH],
  [FLASH, IGNITE],
  [12, FLASH],
  [FLASH, 12],
  [7, 21],
];

/** [c] 챔피언 선택 시작: 내 칸 미드, 챔피언 없음 */
export function startChampSelect() {
  return {
    localPlayerCellId: MY_CELL,
    myTeam: [
      ...OTHERS.slice(0, 2),
      // 점멸을 F, 점화를 D 에 두고 시작 (점멸 위치 기능 확인용)
      {
        cellId: MY_CELL,
        championId: 0,
        championPickIntent: 0,
        assignedPosition: "middle",
        spell1Id: IGNITE,
        spell2Id: FLASH,
      },
      ...OTHERS.slice(2),
    ],
    actions: [
      [{ actorCellId: MY_CELL, type: "pick", championId: 0, completed: false, isInProgress: true }],
    ],
    timer: { phase: "BAN_PICK" },
  };
}

const HEAL = 7;

/** 칼바람 다른 팀원 (챔피언은 처음부터 정해져 있다) */
const ARAM_OTHERS = [
  {
    cellId: 0,
    championId: 157,
    championPickIntent: 0,
    assignedPosition: "",
    spell1Id: 4,
    spell2Id: 3,
  },
  {
    cellId: 1,
    championId: 64,
    championPickIntent: 0,
    assignedPosition: "",
    spell1Id: 4,
    spell2Id: 7,
  },
  {
    cellId: 3,
    championId: 222,
    championPickIntent: 0,
    assignedPosition: "",
    spell1Id: 7,
    spell2Id: 4,
  },
  {
    cellId: 4,
    championId: 134,
    championPickIntent: 0,
    assignedPosition: "",
    spell1Id: 3,
    spell2Id: 4,
  },
];

/** [a] 칼바람 챔피언 선택 시작: 포지션 없음, 내 챔피언(아리)이 바로 정해짐 */
export function startAramChampSelect() {
  return {
    localPlayerCellId: MY_CELL,
    myTeam: [
      ...ARAM_OTHERS.slice(0, 2),
      {
        cellId: MY_CELL,
        championId: ARI,
        championPickIntent: 0,
        assignedPosition: "",
        spell1Id: HEAL,
        spell2Id: FLASH,
      },
      ...ARAM_OTHERS.slice(2),
    ],
    timer: { phase: "BAN_PICK" },
  };
}

export function myChampionId(session) {
  return (
    session?.myTeam.find((member) => member.cellId === session.localPlayerCellId)?.championId ?? 0
  );
}

/** 내 픽 차례를 바꾼다 (칼바람처럼 차례가 없으면 그대로) */
function setMyPick(session, championId, completed) {
  const picked = mapMe(session, (member) => ({ ...member, championId, championPickIntent: 0 }));
  if (!session.actions) return picked;
  return {
    ...picked,
    actions: session.actions.map((group) =>
      group.map((action) =>
        action.actorCellId === session.localPlayerCellId && action.type === "pick"
          ? { ...action, championId, completed, isInProgress: !completed }
          : action,
      ),
    ),
  };
}

export function isMyPickCompleted(session) {
  return (session.actions ?? [])
    .flat()
    .some(
      (action) =>
        action.actorCellId === session.localPlayerCellId &&
        action.type === "pick" &&
        action.completed,
    );
}

const nextChampion = (session) => (myChampionId(session) === ARI ? SYNDRA : ARI);

/** [h] 확정하지 않고 눌러만 두기: 아리 ↔ 신드라. 이미 확정했으면 그대로 */
export function hoverNextChampion(session) {
  if (!session.actions || isMyPickCompleted(session)) return session;
  return setMyPick(session, nextChampion(session), false);
}

/** [p] 내 챔피언 확정: 눌러 둔 챔피언(없으면 아리), 이미 확정했으면 아리 ↔ 신드라 */
export function lockNextChampion(session) {
  const hovered = session.actions && !isMyPickCompleted(session) ? myChampionId(session) : 0;
  return setMyPick(session, hovered || nextChampion(session), true);
}

function mapMe(session, change) {
  return {
    ...session,
    myTeam: session.myTeam.map((member) =>
      member.cellId === session.localPlayerCellId ? change(member) : member,
    ),
  };
}

export function mySpells(session) {
  const me = session?.myTeam.find((member) => member.cellId === session.localPlayerCellId);
  return me ? [me.spell1Id, me.spell2Id] : [0, 0];
}

/** PATCH /lol-champ-select/v1/session/my-selection (보낸 칸만 바꾼다) */
export function setMySelection(session, body) {
  return mapMe(session, (member) => ({
    ...member,
    spell1Id: Number.isInteger(body?.spell1Id) ? body.spell1Id : member.spell1Id,
    spell2Id: Number.isInteger(body?.spell2Id) ? body.spell2Id : member.spell2Id,
  }));
}

/** [s] 사람이 클라이언트에서 스펠을 바꾼 것처럼 */
export function cycleSpells(session) {
  const [d, f] = mySpells(session);
  const index = SPELL_CYCLE.findIndex(([a, b]) => a === d && b === f);
  const [spell1Id, spell2Id] = SPELL_CYCLE[(index + 1) % SPELL_CYCLE.length];
  return setMySelection(session, { spell1Id, spell2Id });
}
