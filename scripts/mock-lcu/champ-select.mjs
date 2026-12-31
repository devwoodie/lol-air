// 가짜 챔피언 선택 세션. 순수 함수만.

const MY_CELL = 2;
const ARI = 103;
const SYNDRA = 134;

const OTHERS = [
  { cellId: 0, championId: 157, championPickIntent: 0, assignedPosition: "top" },
  { cellId: 1, championId: 64, championPickIntent: 0, assignedPosition: "jungle" },
  { cellId: 3, championId: 0, championPickIntent: 222, assignedPosition: "bottom" },
  { cellId: 4, championId: 0, championPickIntent: 0, assignedPosition: "utility" },
];

/** [c] 챔피언 선택 시작: 내 칸 미드, 챔피언 없음 */
export function startChampSelect() {
  return {
    localPlayerCellId: MY_CELL,
    myTeam: [
      ...OTHERS.slice(0, 2),
      { cellId: MY_CELL, championId: 0, championPickIntent: 0, assignedPosition: "middle" },
      ...OTHERS.slice(2),
    ],
    timer: { phase: "BAN_PICK" },
  };
}

export function myChampionId(session) {
  return (
    session?.myTeam.find((member) => member.cellId === session.localPlayerCellId)?.championId ?? 0
  );
}

/** [p] 내 챔피언 고정: 처음엔 아리, 다시 누르면 아리 ↔ 신드라 */
export function lockNextChampion(session) {
  const next = myChampionId(session) === ARI ? SYNDRA : ARI;
  return {
    ...session,
    myTeam: session.myTeam.map((member) =>
      member.cellId === session.localPlayerCellId
        ? { ...member, championId: next, championPickIntent: 0 }
        : member,
    ),
  };
}
