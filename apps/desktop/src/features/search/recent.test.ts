import { addRecent, loadRecent, removeRecent, saveRecent } from "./recent";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("최근 검색", () => {
  it("새 것이 앞, 같은 이름(대소문자 무시)은 하나, 5개까지", () => {
    let list: string[] = [];
    for (const id of ["a#KR1", "b#KR1", "c#KR1", "d#KR1", "e#KR1", "f#KR1"])
      list = addRecent(list, id);
    expect(list).toEqual(["f#KR1", "e#KR1", "d#KR1", "c#KR1", "b#KR1"]);
    expect(addRecent(list, "C#kr1")).toEqual(["C#kr1", "f#KR1", "e#KR1", "d#KR1", "b#KR1"]);
    expect(removeRecent(list, "e#KR1")).toEqual(["f#KR1", "d#KR1", "c#KR1", "b#KR1"]);
  });

  it("저장했다가 다시 읽는다", () => {
    saveRecent(["바람의검객#KR1"]);
    expect(loadRecent()).toEqual(["바람의검객#KR1"]);
  });

  it("저장소가 깨졌거나 막혀도 빈 목록", () => {
    localStorage.setItem("lol-air:recent-searches", "{not json");
    expect(loadRecent()).toEqual([]);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(loadRecent()).toEqual([]);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => saveRecent(["a#KR1"])).not.toThrow();
  });
});
