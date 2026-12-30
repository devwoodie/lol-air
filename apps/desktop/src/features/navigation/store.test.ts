import { useNavigationStore } from "./store";

describe("useNavigationStore", () => {
  beforeEach(() => {
    useNavigationStore.getState().reset();
  });

  it("항상 홈에서 시작", () => {
    expect(useNavigationStore.getState().page).toBe("home");
  });

  it("화면을 바꾼다", () => {
    useNavigationStore.getState().navigate("settings");
    expect(useNavigationStore.getState().page).toBe("settings");
  });
});
