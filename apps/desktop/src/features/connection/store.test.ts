import { useConnectionStore } from "./store";

describe("useConnectionStore", () => {
  beforeEach(() => {
    useConnectionStore.getState().reset();
  });

  it("처음은 대기", () => {
    expect(useConnectionStore.getState().status).toBe("waiting");
  });

  it("상태를 바꾼다", () => {
    useConnectionStore.getState().setStatus("connected");
    expect(useConnectionStore.getState().status).toBe("connected");
    useConnectionStore.getState().setStatus("disconnected");
    expect(useConnectionStore.getState().status).toBe("disconnected");
  });
});
