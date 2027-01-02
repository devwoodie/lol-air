import { KEEP_ONCE_NAMED } from "./names-ready";

const query = (namesReady: boolean | undefined, dataUpdateCount = 1) => ({
  state: { data: { namesReady }, dataUpdateCount },
});

describe("이름이 비어 온 값 다시 받기", () => {
  it("이름이 있으면 다시 받지 않는다", () => {
    for (const ready of [true, undefined]) {
      expect(KEEP_ONCE_NAMED.staleTime(query(ready))).toBe(Infinity);
      expect(KEEP_ONCE_NAMED.refetchInterval(query(ready))).toBe(false);
    }
  });

  it("비어 있으면 다시 받되, 다섯 번에서 멈추고 다음에 열 때 또 받는다", () => {
    expect(KEEP_ONCE_NAMED.refetchInterval(query(false, 1))).toBe(3_000);
    expect(KEEP_ONCE_NAMED.refetchInterval(query(false, 5))).toBe(false);
    expect(KEEP_ONCE_NAMED.staleTime(query(false, 5))).toBe(0);
  });
});
