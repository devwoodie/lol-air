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

describe("수동 업데이트 확인 결과", () => {
  it("업데이트 확인·업데이트 버튼은 대표 색 바탕 + 어두운 글자", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status());
    renderWith(<UpdateVersionRow />);
    const check = await screen.findByRole("button", { name: "업데이트 확인" });
    expect(check).toHaveClass("bg-air-accent", "text-air-on-accent");
    expect(screen.getByText("앱 버전")).toBeInTheDocument();
    // 순서: 상태 문구·버튼 → 숫자(맨 뒤)
    const end = screen.getByTestId("version-line-end");
    expect(end.lastElementChild).toHaveTextContent("0.1.0");
    expect(end.lastElementChild).toHaveClass("tabular-nums");
    expect(Array.from(end.children).indexOf(check)).toBeLessThan(end.children.length - 1);
  });

  it("확인하는 동안 로딩 문구, 끝나면 최신이라는 문구가 남는다", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status());
    let finish: (value: unknown) => void = () => {};
    vi.mocked(updaterApi.check).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderWith(<UpdateVersionRow />);
    fireEvent.click(await screen.findByRole("button", { name: "업데이트 확인" }));
    expect(await screen.findByText("확인하는 중…")).toBeInTheDocument();
    act(() => finish(status({ upToDate: true })));
    expect(await screen.findByText("최신 버전이에요")).toBeInTheDocument();
    expect(screen.queryByText("확인하는 중…")).not.toBeInTheDocument();
  });

  it("새 버전이 있으면 새 버전 표시와 업데이트 버튼", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status());
    vi.mocked(updaterApi.check).mockResolvedValue(status({ readyVersion: "v1.1.0" }));
    renderWith(<UpdateVersionRow />);
    fireEvent.click(await screen.findByRole("button", { name: "업데이트 확인" }));
    expect(await screen.findByText("새 버전 v1.1.0 있음")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "업데이트" })).toBeInTheDocument();
  });

  it("확인하지 못하면 문구와 다시 시도가 남고, 다시 시도로 다시 확인", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status());
    vi.mocked(updaterApi.check)
      .mockRejectedValueOnce({ kind: "checkFailed", message: "업데이트를 확인하지 못했어요" })
      .mockResolvedValueOnce(status({ upToDate: true }));
    renderWith(<UpdateVersionRow />);
    fireEvent.click(await screen.findByRole("button", { name: "업데이트 확인" }));
    expect(await screen.findByText("업데이트를 확인하지 못했어요")).toBeInTheDocument();
    // 상태 이벤트가 와도(확인 끝) 실패 문구는 사라지지 않는다
    act(() => emit?.(status()));
    expect(screen.getByText("업데이트를 확인하지 못했어요")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByText("최신 버전이에요")).toBeInTheDocument();
    expect(screen.queryByText("업데이트를 확인하지 못했어요")).not.toBeInTheDocument();
    expect(updaterApi.check).toHaveBeenCalledTimes(2);
  });

  it("자동 확인이 실패해도(상태만 바뀜) 실패 문구는 없다", async () => {
    vi.mocked(updaterApi.status).mockResolvedValue(status());
    renderWith(<UpdateVersionRow />);
    await screen.findByRole("button", { name: "업데이트 확인" });
    act(() => emit?.(status({ checking: true })));
    expect(await screen.findByText("확인하는 중…")).toBeInTheDocument();
    act(() => emit?.(status({ checking: false })));
    await waitFor(() => expect(screen.queryByText("확인하는 중…")).not.toBeInTheDocument());
    expect(screen.queryByText("업데이트를 확인하지 못했어요")).not.toBeInTheDocument();
    expect(screen.queryByText("최신 버전이에요")).not.toBeInTheDocument();
  });
});
