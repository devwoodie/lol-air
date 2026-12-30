import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { searchConfig } from "../../lib/search-config";
import { searchApi } from "../../lib/tauri";
import { DETAIL, match } from "../matches/fixtures";
import { SearchPage } from "./SearchPage";

vi.mock("../../lib/tauri", () => ({
  searchApi: { summoner: vi.fn(), matches: vi.fn(), detail: vi.fn() },
}));
vi.mock("../../lib/search-config", () => ({ searchConfig: vi.fn() }));

const API = "http://localhost:3000";
const PUUID = "mock-acct0-".padEnd(78, "0");

const SUMMONER = {
  puuid: PUUID,
  gameName: "바람의검객",
  tagLine: "KR1",
  profileIconId: 29,
  summonerLevel: 287,
  ranks: {
    solo: { tier: "EMERALD", division: "II", leaguePoints: 54, wins: 120, losses: 98 },
    flex: null,
  },
};

const page = (start: number, count = 10) =>
  Array.from({ length: count }, (_, index) =>
    match({ gameId: start + index, matchId: `KR_${start + index}` }),
  );

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SearchPage />
    </QueryClientProvider>,
  );
}

function search(text: string) {
  const input = screen.getByRole("searchbox", { name: "소환사 검색" });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.submit(input.closest("form") as HTMLFormElement);
}

function rows() {
  return Array.from(screen.getByRole("list", { name: "검색 전적" }).children) as HTMLElement[];
}

beforeEach(() => {
  vi.mocked(searchConfig).mockReturnValue({ enabled: true, apiBase: API });
  vi.mocked(searchApi.summoner).mockResolvedValue(SUMMONER);
  vi.mocked(searchApi.matches).mockImplementation(async (_base, _puuid, start) =>
    start === 0 ? page(0) : start === 10 ? page(10, 4) : [],
  );
  vi.mocked(searchApi.detail).mockResolvedValue(DETAIL);
});

afterEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe("소환사 검색", () => {
  it("꺼져 있으면 정식 키 승인 뒤에 열린다고 알린다", () => {
    vi.mocked(searchConfig).mockReturnValue({ enabled: false, apiBase: API });
    renderPage();
    expect(screen.getByText("Riot 정식 API 키 승인 후 열려요")).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("검색창: 이름#태그, KR 고정 표시, 형식이 틀리면 안내만", () => {
    renderPage();
    expect(screen.getByRole("searchbox", { name: "소환사 검색" })).toHaveAttribute(
      "placeholder",
      "이름#태그",
    );
    expect(screen.getByText("KR")).toBeInTheDocument();
    search("이름만");
    expect(screen.getByText("이름#태그 형식으로 입력해 주세요")).toBeInTheDocument();
    expect(searchApi.summoner).not.toHaveBeenCalled();
  });

  it("엔터로 검색: 프로필·랭크 카드·전적 10판", async () => {
    renderPage();
    search("  바람의검객#KR1 ");
    expect(screen.getByLabelText("검색 중")).toBeInTheDocument();
    expect(await screen.findByText("바람의검객")).toBeInTheDocument();
    expect(searchApi.summoner).toHaveBeenCalledWith(API, "바람의검객#KR1", "kr");
    expect(screen.getByText("레벨 287")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "솔로 랭크" })).toHaveTextContent("54 LP");
    expect(screen.getByRole("region", { name: "자유 랭크" })).toBeInTheDocument();
    await waitFor(() => expect(rows()).toHaveLength(10));
    expect(searchApi.matches).toHaveBeenCalledWith(API, PUUID, 0);
    expect(
      within(rows()[0] as HTMLElement).getByRole("list", { name: "아이템" }),
    ).toBeInTheDocument();
  });

  it("더 보기로 10판씩, 끝나면 버튼이 사라진다", async () => {
    renderPage();
    search("바람의검객#KR1");
    await waitFor(() => expect(rows()).toHaveLength(10));
    fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    await waitFor(() => expect(rows()).toHaveLength(14));
    expect(searchApi.matches).toHaveBeenLastCalledWith(API, PUUID, 10);
    expect(screen.queryByRole("button", { name: "더 보기" })).not.toBeInTheDocument();
  });

  it("줄을 누르면 상세 (matchId·검색한 puuid 로)", async () => {
    renderPage();
    search("바람의검객#KR1");
    await waitFor(() => expect(rows()).toHaveLength(10));
    fireEvent.click(within(rows()[1] as HTMLElement).getAllByRole("button")[0] as HTMLElement);
    const detail = await within(rows()[1] as HTMLElement).findByRole("region", {
      name: "경기 상세",
    });
    expect(await within(detail).findAllByRole("table")).toHaveLength(2);
    expect(searchApi.detail).toHaveBeenCalledWith(API, "KR_1", PUUID);
  });

  it.each([
    [{ kind: "notFound", message: "소환사를 찾을 수 없어요" }, "소환사를 찾을 수 없어요"],
    [{ kind: "rateLimited", message: "x" }, "잠시 후 다시 시도해 주세요"],
    [{ kind: "unreachable", message: "x" }, "검색 서버에 연결할 수 없어요"],
    [
      { kind: "notConfigured", message: "검색 서버 설정이 아직 안 됐어요" },
      "검색 서버 설정이 아직 안 됐어요",
    ],
  ])("오류 %o → %s", async (error, text) => {
    vi.mocked(searchApi.summoner).mockRejectedValue(error);
    renderPage();
    search("없는사람#KR1");
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it("전적을 못 불러오면 그 자리에 안내와 다시 시도", async () => {
    vi.mocked(searchApi.matches).mockRejectedValueOnce({ kind: "rateLimited", message: "x" });
    renderPage();
    search("바람의검객#KR1");
    expect(await screen.findByText("잠시 후 다시 시도해 주세요")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    await waitFor(() => expect(rows()).toHaveLength(10));
  });

  it("최근 검색 5개: 누르면 다시 검색, X 로 지우기, 다시 켜도 남는다", async () => {
    const { unmount } = renderPage();
    search("바람의검객#KR1");
    await screen.findByText("바람의검객");
    const recent = screen.getByRole("list", { name: "최근 검색" });
    expect(within(recent).getByRole("button", { name: "바람의검객#KR1" })).toBeInTheDocument();
    unmount();

    renderPage();
    const again = screen.getByRole("list", { name: "최근 검색" });
    fireEvent.click(within(again).getByRole("button", { name: "바람의검객#KR1" }));
    expect(await screen.findByText("바람의검객")).toBeInTheDocument();
    fireEvent.click(within(again).getByRole("button", { name: "바람의검객#KR1 지우기" }));
    expect(screen.queryByRole("list", { name: "최근 검색" })).not.toBeInTheDocument();
  });
});
