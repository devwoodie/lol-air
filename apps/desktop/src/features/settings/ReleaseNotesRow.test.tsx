import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { releaseNotesApi, updaterApi } from "../../lib/tauri";
import fixtures from "./fixtures/releases.json";
import { ReleaseNotesRow } from "./ReleaseNotesRow";

vi.mock("../../lib/tauri", () => ({
  releaseNotesApi: { list: vi.fn(), openReleasesPage: vi.fn() },
  updaterApi: { status: vi.fn() },
  onUpdateChanged: vi.fn(() => () => {}),
}));

function renderRow() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ReleaseNotesRow />
    </QueryClientProvider>,
  );
}

const toggle = () => screen.getByRole("button", { name: "업데이트 내역" });

beforeEach(() => {
  vi.mocked(updaterApi.status).mockResolvedValue({
    enabled: true,
    currentVersion: "1.0.1",
    readyVersion: null,
    checking: false,
    upToDate: true,
  });
  vi.mocked(releaseNotesApi.list).mockResolvedValue(fixtures);
});

afterEach(() => vi.clearAllMocks());

describe("업데이트 내역 접는 줄", () => {
  it("기본 접힘, 펼칠 때 처음 한 번만 불러온다", async () => {
    renderRow();
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(releaseNotesApi.list).not.toHaveBeenCalled();
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    const list = await screen.findByRole("list", { name: "업데이트 내역" });
    const entries = within(list).getAllByRole("listitem", { name: /^1\.0\./ });
    expect(entries.map((e) => e.getAttribute("aria-label"))).toEqual(["1.0.1", "1.0.0"]);
    fireEvent.click(toggle());
    fireEvent.click(toggle());
    expect(releaseNotesApi.list).toHaveBeenCalledTimes(1);
  });

  it("버전·날짜·구역·항목, 지금 버전 배지, 커밋 해시 없음", async () => {
    renderRow();
    fireEvent.click(toggle());
    const latest = await screen.findByRole("listitem", { name: "1.0.1" });
    expect(latest).toHaveTextContent("1.0.1");
    expect(latest).toHaveTextContent("12월 31일");
    expect(within(latest).getByText("지금 버전")).toBeInTheDocument();
    expect(latest).toHaveTextContent("고친 것");
    expect(latest).toHaveTextContent("업데이트 확인 결과가 화면에 안 보이던 문제");
    expect(latest.textContent).not.toMatch(/74b7c29|https?:/);
    const older = screen.getByRole("listitem", { name: "1.0.0" });
    expect(within(older).queryByText("지금 버전")).not.toBeInTheDocument();
  });

  it("불러오는 동안 안내, 실패하면 다시 시도", async () => {
    let fail: (reason: unknown) => void = () => {};
    vi.mocked(releaseNotesApi.list)
      .mockReturnValueOnce(new Promise((_, reject) => (fail = reject)))
      .mockResolvedValueOnce(fixtures);
    renderRow();
    fireEvent.click(toggle());
    expect(screen.getByText("불러오는 중이에요")).toBeInTheDocument();
    fail({ kind: "unavailable", message: "x" });
    expect(await screen.findByText("업데이트 내역을 불러오지 못했어요")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByRole("listitem", { name: "1.0.1" })).toBeInTheDocument();
  });

  it("GitHub 에서 전체 보기는 외부 브라우저로", async () => {
    renderRow();
    fireEvent.click(toggle());
    await screen.findByRole("listitem", { name: "1.0.1" });
    fireEvent.click(screen.getByRole("button", { name: "GitHub에서 전체 보기" }));
    await waitFor(() => expect(releaseNotesApi.openReleasesPage).toHaveBeenCalled());
  });
});
