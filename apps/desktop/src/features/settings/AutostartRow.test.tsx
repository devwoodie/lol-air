import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { autostartApi } from "../../lib/tauri";
import { AutostartRow } from "./AutostartRow";

vi.mock("../../lib/tauri", () => ({
  autostartApi: { get: vi.fn(), set: vi.fn() },
}));

const LABEL = "컴퓨터를 켜면 LOL.AIR 자동 실행";

function renderRow() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AutostartRow />
    </QueryClientProvider>,
  );
}

const toggle = () => screen.getByRole("switch", { name: LABEL });

afterEach(() => vi.clearAllMocks());

describe("로그인 시 자동 실행", () => {
  it("OS 등록 상태를 보여 주고, 켜면 등록 후 다시 읽은 값으로", async () => {
    vi.mocked(autostartApi.get).mockResolvedValue({ enabled: false, available: true });
    vi.mocked(autostartApi.set).mockResolvedValue({ enabled: true, available: true });
    renderRow();
    await waitFor(() => expect(toggle()).toBeEnabled());
    expect(toggle()).toHaveAttribute("aria-checked", "false");
    expect(
      screen.getByText("켜 두면 롤을 켤 때마다 앱을 따로 열 필요가 없어요."),
    ).toBeInTheDocument();
    fireEvent.click(toggle());
    await waitFor(() => expect(autostartApi.set).toHaveBeenCalledWith(true));
    await waitFor(() => expect(toggle()).toHaveAttribute("aria-checked", "true"));
  });

  it("실패하면 그대로 두고 오류 한 줄", async () => {
    vi.mocked(autostartApi.get).mockResolvedValue({ enabled: false, available: true });
    vi.mocked(autostartApi.set).mockRejectedValue({ kind: "failed", message: "x" });
    renderRow();
    await waitFor(() => expect(toggle()).toBeEnabled());
    fireEvent.click(toggle());
    expect(await screen.findByText("자동 실행 설정을 바꾸지 못했어요")).toBeInTheDocument();
    expect(toggle()).toHaveAttribute("aria-checked", "false");
  });

  it("개발 빌드에서는 막고 안내", async () => {
    vi.mocked(autostartApi.get).mockResolvedValue({ enabled: false, available: false });
    renderRow();
    const note = await screen.findByText("설치된 앱에서만 설정할 수 있어요");
    // 설명 바로 아랫줄에 붙는다 (줄 밖에 두면 사이가 벌어진다)
    expect(note.previousElementSibling).toHaveTextContent("켜 두면 롤을 켤 때마다");
    expect(toggle()).toBeDisabled();
    fireEvent.click(toggle());
    expect(autostartApi.set).not.toHaveBeenCalled();
  });
});
