import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { onUpdateChanged, updaterApi } from "../../lib/tauri";
import { UpdateVersionRow } from "./UpdateVersionRow";
import { UpdateNotice } from "./UpdateNotice";
import { useUpdateNoticeStore } from "./store";

vi.mock("../../lib/tauri", () => ({
  updaterApi: { status: vi.fn(), check: vi.fn(), install: vi.fn() },
  onUpdateChanged: vi.fn(),
}));

const status = (overrides: Record<string, unknown> = {}) => ({
  enabled: true,
  currentVersion: "0.1.0",
  readyVersion: null,
  checking: false,
  upToDate: false,
  ...overrides,
});

let emit: ((payload: unknown) => void) | null = null;

function renderWith(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  vi.mocked(onUpdateChanged).mockImplementation((handler) => {
    emit = handler;
    return () => {};
  });
  vi.mocked(updaterApi.install).mockResolvedValue(undefined);
});

afterEach(() => {
  vi.clearAllMocks();
  emit = null;
  useUpdateNoticeStore.setState({ dismissed: false });
});

describe("업데이트 준비 알림", () => {
  it("준비되면 새 버전과 다시 시작 버튼, 누르면 설치", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status({ readyVersion: "v0.2.0" }));
    renderWith(<UpdateNotice />);
    const notice = await screen.findByRole("status", { name: "업데이트" });
    expect(notice).toHaveTextContent("새 버전 v0.2.0");
    fireEvent.click(screen.getByRole("button", { name: "다시 시작해서 업데이트" }));
    await waitFor(() => expect(updaterApi.install).toHaveBeenCalledWith(false));
  });

  it("준비 전에는 없고, 준비됐다는 이벤트가 오면 나타난다", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status());
    renderWith(<UpdateNotice />);
    await waitFor(() => expect(updaterApi.status).toHaveBeenCalled());
    expect(screen.queryByRole("status", { name: "업데이트" })).not.toBeInTheDocument();
    act(() => emit?.(status({ readyVersion: "v0.2.0" })));
    expect(await screen.findByRole("status", { name: "업데이트" })).toBeInTheDocument();
  });

  it("나중에: 이번 실행 동안 숨김", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status({ readyVersion: "v0.2.0" }));
    renderWith(<UpdateNotice />);
    fireEvent.click(await screen.findByRole("button", { name: "나중에" }));
    expect(screen.queryByRole("status", { name: "업데이트" })).not.toBeInTheDocument();
    act(() => emit?.(status({ readyVersion: "v0.2.0" })));
    expect(screen.queryByRole("status", { name: "업데이트" })).not.toBeInTheDocument();
  });

  it("게임 중이면 한 번 더 묻고, 그래도 누르면 진행", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status({ readyVersion: "v0.2.0" }));
    vi.mocked(updaterApi.install).mockRejectedValueOnce({ kind: "inGame", message: "x" });
    renderWith(<UpdateNotice />);
    fireEvent.click(await screen.findByRole("button", { name: "다시 시작해서 업데이트" }));
    expect(await screen.findByText("게임이 끝난 뒤에 업데이트할게요")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "그래도 지금 업데이트" }));
    await waitFor(() => expect(updaterApi.install).toHaveBeenLastCalledWith(true));
  });
});

describe("설정 정보의 버전 줄", () => {
  it("개발 빌드는 개발 버전 표시, 확인 버튼 없음", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status({ enabled: false }));
    renderWith(<UpdateVersionRow />);
    expect(await screen.findByText("개발 버전")).toBeInTheDocument();
    expect(screen.getByText("0.1.0")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "업데이트 확인" })).not.toBeInTheDocument();
  });

  it("최신이면 최신 버전이에요, 업데이트 확인 버튼으로 수동 확인", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status({ upToDate: true }));
    vi.mocked(updaterApi.check).mockResolvedValue(status({ readyVersion: "v0.2.0" }));
    renderWith(<UpdateVersionRow />);
    expect(await screen.findByText("최신 버전이에요")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "업데이트 확인" }));
    expect(await screen.findByText("새 버전 v0.2.0 있음")).toBeInTheDocument();
  });

  it("새 버전이 있으면 표시와 업데이트 버튼", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status({ readyVersion: "v0.2.0" }));
    renderWith(<UpdateVersionRow />);
    expect(await screen.findByText("새 버전 v0.2.0 있음")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "업데이트" }));
    await waitFor(() => expect(updaterApi.install).toHaveBeenCalledWith(false));
  });
});
