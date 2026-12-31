import { mergePlayers, suggest, type KnownPlayer } from "./known-players";

const player = (
  riotId: string,
  at: number,
  source: KnownPlayer["source"] = "played",
): KnownPlayer => ({
  riotId,
  source,
  championId: null,
  profileIconId: null,
  at,
});

describe("아는 소환사 추천", () => {
  const players = [
    player("Hide on bush#KR1", 5, "recent"),
    player("hideout#KR2", 9),
    player("바람의검객#KR1", 7, "seen"),
    player("Hide Pro#0915", 3),
  ];

  it("대소문자·공백 무시 포함 검색, 최근 순", () => {
    expect(suggest(players, "HIDE").map((p) => p.riotId)).toEqual([
      "hideout#KR2",
      "Hide on bush#KR1",
      "Hide Pro#0915",
    ]);
    expect(suggest(players, "hideon").map((p) => p.riotId)).toEqual(["Hide on bush#KR1"]);
    expect(suggest(players, "검객#kr").map((p) => p.riotId)).toEqual(["바람의검객#KR1"]);
  });

  it("빈 입력은 추천 없음, 6개까지", () => {
    expect(suggest(players, "  ")).toEqual([]);
    const many = Array.from({ length: 10 }, (_, i) => player(`이름${i}#KR1`, i));
    expect(suggest(many, "이름")).toHaveLength(6);
    expect(suggest(many, "이름")[0]?.riotId).toBe("이름9#KR1");
  });

  it("합치기: 같은 사람(대소문자 무시)은 하나, 최근 시각, 최근 검색 출처 유지, 200명까지 오래된 것부터 지움", () => {
    const merged = mergePlayers([player("A#KR1", 1, "recent")], [player("a#kr1", 5, "played")]);
    expect(merged).toEqual([{ ...player("a#kr1", 5, "recent") }]);
    const crowd = Array.from({ length: 205 }, (_, i) => player(`p${i}#KR1`, i));
    const capped = mergePlayers([], crowd);
    expect(capped).toHaveLength(200);
    expect(capped.some((p) => p.riotId === "p0#KR1")).toBe(false);
  });
});
