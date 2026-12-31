import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { searchConfig } from "../../lib/search-config";
import { searchApi } from "../../lib/tauri";
import { DETAIL, match } from "../matches/fixtures";
import { useNavigationStore } from "../navigation/store";
import { useKnownPlayersStore } from "./known-players";
import { useSearchStore } from "./store";
import { SearchPage } from "./SearchPage";

vi.mock("../../lib/tauri", () => ({
  searchApi: { summoner: vi.fn(), matches: vi.fn(), detail: vi.fn() },
}));
vi.mock("../../lib/search-config", () => ({ searchConfig: vi.fn() }));

const API = "http://localhost:3900";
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

function input() {
  return screen.getByRole("combobox", { name: "소환사 검색" });
}

function search(text: string) {
  const input = screen.getByRole("combobox", { name: "소환사 검색" });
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
  useKnownPlayersStore.setState({ players: [] });
  useNavigationStore.getState().reset();
  useSearchStore.getState().clear();
});

describe("소환사 검색", () => {
  it("꺼져 있으면 정식 키 승인 뒤에 열린다고 알린다", () => {
    vi.mocked(searchConfig).mockReturnValue({ enabled: false, apiBase: API });
    renderPage();
    expect(screen.getByText("Riot 정식 API 키 승인 후 열려요")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("검색창: 이름#태그, KR 고정 표시, 형식이 틀리면 안내만", () => {
    renderPage();
    expect(input()).toHaveAttribute("placeholder", "이름#태그");
    expect(screen.getByText("KR")).toBeInTheDocument();
  });

  it("한글 조합 중 Enter 는 무시, 조합이 끝난 뒤 Enter 로 검색", () => {
    renderPage();
    fireEvent.change(input(), { target: { value: "바람의검객#KR1" } });
    fireEvent.keyDown(input(), { key: "Enter", isComposing: true });
    fireEvent.keyDown(input(), { key: "Enter", keyCode: 229 });
    expect(searchApi.summoner).not.toHaveBeenCalled();
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(searchApi.summoner).toHaveBeenCalledTimes(1);
    expect(searchApi.summoner).toHaveBeenCalledWith(API, "바람의검객#KR1", "kr");
  });

  it("글자 종류·짧은 태그는 막지 않는다 (자모 이름)", () => {
    renderPage();
    search("ㄴㅇㄹ#ㅇㄹ");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(searchApi.summoner).toHaveBeenCalledWith(API, "ㄴㅇㄹ#ㅇㄹ", "kr");
  });

  it.each([
    ["이름만", "이름#태그 형식으로 입력해 주세요"],
    ["이름#", "태그를 입력해 주세요(# 뒤)"],
    ["#KR1", "이름을 입력해 주세요(# 앞)"],
    ["이름#ABCDEF", "이름은 16자, 태그는 5자까지예요"],
  ])("형식 안내: %s → %s", (text, message) => {
    renderPage();
    search(text);
    expect(screen.getByRole("alert")).toHaveTextContent(message);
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

  it("서버가 이상한 JSON 을 주면(모양이 다름) 검색 서버에 연결할 수 없어요", async () => {
    vi.mocked(searchApi.summoner).mockResolvedValue({ hello: "other server" });
    renderPage();
    search("바람의검객#KR1");
    expect(await screen.findByText("검색 서버에 연결할 수 없어요")).toBeInTheDocument();
    expect(screen.queryByText("소환사를 찾을 수 없어요")).not.toBeInTheDocument();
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

describe("추천 소환사", () => {
  const seed = () =>
    useKnownPlayersStore.setState({
      players: [
        { riotId: "Hide on bush#KR1", source: "recent", championId: null, profileIconId: 6, at: 5 },
        { riotId: "hideout#KR2", source: "played", championId: 103, profileIconId: null, at: 9 },
        { riotId: "다른사람#KR1", source: "seen", championId: null, profileIconId: null, at: 7 },
      ],
    });

  function options() {
    return within(screen.getByRole("listbox", { name: "추천 소환사" })).getAllByRole("option");
  }

  it("한 글자부터 대소문자·공백 무시로 추천, 최근 순, 일치 부분 굵게, 출처", () => {
    seed();
    renderPage();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    fireEvent.change(input(), { target: { value: "HIDEO" } });
    expect(input()).toHaveAttribute("aria-expanded", "true");
    const [first, second] = options();
    expect(first).toHaveTextContent("hideout#KR2");
    expect(first).toHaveTextContent("같이 한 게임");
    expect(first?.querySelector("b")).toHaveTextContent("hideo");
    expect(first?.querySelector("img")).toHaveAttribute(
      "src",
      expect.stringContaining("champion-icons/103.png"),
    );
    expect(second).toHaveTextContent("Hide on bush#KR1");
    expect(second).toHaveTextContent("최근 검색");
    expect(second?.querySelector("b")).toHaveTextContent("Hide o");
  });

  it("추천이 없으면 드롭다운을 숨긴다", () => {
    seed();
    renderPage();
    fireEvent.change(input(), { target: { value: "zzz" } });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(input()).toHaveAttribute("aria-expanded", "false");
  });

  it("위·아래 화살표로 고르고 Enter 로 바로 검색, Esc 로 닫기", () => {
    seed();
    renderPage();
    fireEvent.change(input(), { target: { value: "hide" } });
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    const [first, second] = options();
    expect(input()).toHaveAttribute("aria-activedescendant", first?.id);
    expect(first).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    expect(input()).toHaveAttribute("aria-activedescendant", second?.id);
    fireEvent.keyDown(input(), { key: "ArrowUp" });
    expect(input()).toHaveAttribute("aria-activedescendant", first?.id);
    fireEvent.keyDown(input(), { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.change(input(), { target: { value: "hide" } });
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    fireEvent.keyDown(input(), { key: "ArrowDown" });
    fireEvent.keyDown(input(), { key: "Enter" });
    expect(searchApi.summoner).toHaveBeenCalledWith(API, "Hide on bush#KR1", "kr");
    expect(input()).toHaveValue("Hide on bush#KR1");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("마우스로 누르면 바로 검색", () => {
    seed();
    renderPage();
    fireEvent.change(input(), { target: { value: "다른" } });
    fireEvent.mouseDown(options()[0] as HTMLElement);
    expect(searchApi.summoner).toHaveBeenCalledWith(API, "다른사람#KR1", "kr");
  });

  it("검색한 사람과 검색 결과 상세에서 본 사람을 기억한다", async () => {
    renderPage();
    search("바람의검객#KR1");
    await waitFor(() => expect(rows()).toHaveLength(10));
    fireEvent.click(within(rows()[0] as HTMLElement).getAllByRole("button")[0] as HTMLElement);
    await within(rows()[0] as HTMLElement).findAllByRole("table");
    const players = useKnownPlayersStore.getState().players;
    expect(players.find((p) => p.riotId === "바람의검객#KR1")).toMatchObject({
      source: "recent",
      profileIconId: 29,
    });
    // 상세의 태그 있는 사람만 (검색한 사람 줄은 빼고)
    expect(players.find((p) => p.riotId === "플레이어2#KR1")).toMatchObject({
      source: "seen",
      championId: 102,
    });
    expect(players.some((p) => p.riotId.startsWith("Hide on bush"))).toBe(false);
  });
});

describe("이름 눌러 검색", () => {
  it("다른 화면에서 넘겨준 이름(pendingSearch)으로 바로 검색", async () => {
    useNavigationStore.getState().openSearch("바람의검객#KR1");
    renderPage();
    expect(await screen.findByText("바람의검객")).toBeInTheDocument();
    expect(searchApi.summoner).toHaveBeenCalledWith(API, "바람의검객#KR1", "kr");
    expect(input()).toHaveValue("바람의검객#KR1");
    expect(useNavigationStore.getState().pendingSearch).toBeNull();
    // 최근 검색에도 남는다
    expect(
      within(screen.getByRole("list", { name: "최근 검색" })).getByRole("button", {
        name: "바람의검객#KR1",
      }),
    ).toBeInTheDocument();
  });

  it("검색 결과 상세의 다른 이름을 누르면 같은 화면에서 새 검색, 이전 소환사로 돌아가기", async () => {
    renderPage();
    search("바람의검객#KR1");
    await waitFor(() => expect(rows()).toHaveLength(10));
    fireEvent.click(within(rows()[0] as HTMLElement).getAllByRole("button")[0] as HTMLElement);
    const [ours] = await within(rows()[0] as HTMLElement).findAllByRole("table");
    vi.mocked(searchApi.summoner).mockResolvedValueOnce({
      ...SUMMONER,
      gameName: "플레이어2",
      puuid: "p2".padEnd(78, "0"),
    });
    fireEvent.click(within(ours as HTMLElement).getByRole("button", { name: "플레이어2#KR1" }));
    await waitFor(() =>
      expect(searchApi.summoner).toHaveBeenLastCalledWith(API, "플레이어2#KR1", "kr"),
    );
    expect(input()).toHaveValue("플레이어2#KR1");
    expect(await screen.findByText("플레이어2")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "이전 소환사 바람의검객#KR1" }));
    expect(input()).toHaveValue("바람의검객#KR1");
    expect(await screen.findByText("바람의검객")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /이전 소환사/ })).not.toBeInTheDocument();
  });
});

describe("다른 메뉴에 갔다 와도 검색 결과 유지", () => {
  /** 같은 QueryClient 에서 검색 화면을 내렸다가(다른 메뉴) 다시 올린다 */
  function renderSwitchable() {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(
      <QueryClientProvider client={client}>
        <main>
          <SearchPage />
        </main>
      </QueryClientProvider>,
    );
    return {
      leave: () =>
        view.rerender(
          <QueryClientProvider client={client}>
            <main>
              <p>다른 메뉴</p>
            </main>
          </QueryClientProvider>,
        ),
      back: () =>
        view.rerender(
          <QueryClientProvider client={client}>
            <main>
              <SearchPage />
            </main>
          </QueryClientProvider>,
        ),
    };
  }

  it("결과·더 보기·펼친 경기·이전 소환사가 그대로, 다시 요청하지 않는다", async () => {
    const { leave, back } = renderSwitchable();
    search("바람의검객#KR1");
    await waitFor(() => expect(rows()).toHaveLength(10));
    // 다른 사람으로 갔다가(이전 소환사 쌓임) 그 사람 결과에서 더 보기·경기 펼치기
    vi.mocked(searchApi.summoner).mockResolvedValueOnce({ ...SUMMONER, gameName: "두번째" });
    search("두번째#KR1");
    expect(await screen.findByText("두번째")).toBeInTheDocument();
    await waitFor(() => expect(rows()).toHaveLength(10));
    fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    await waitFor(() => expect(rows()).toHaveLength(14));
    fireEvent.click(within(rows()[2] as HTMLElement).getAllByRole("button")[0] as HTMLElement);
    await within(rows()[2] as HTMLElement).findAllByRole("table");
    const calls = {
      summoner: vi.mocked(searchApi.summoner).mock.calls.length,
      matches: vi.mocked(searchApi.matches).mock.calls.length,
      detail: vi.mocked(searchApi.detail).mock.calls.length,
    };

    leave();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    back();

    expect(input()).toHaveValue("두번째#KR1");
    expect(screen.getByText("두번째")).toBeInTheDocument();
    expect(rows()).toHaveLength(14);
    expect(within(rows()[2] as HTMLElement).getAllByRole("button")[0]).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("button", { name: "이전 소환사 바람의검객#KR1" })).toBeInTheDocument();
    expect(vi.mocked(searchApi.summoner).mock.calls.length).toBe(calls.summoner);
    expect(vi.mocked(searchApi.matches).mock.calls.length).toBe(calls.matches);
    expect(vi.mocked(searchApi.detail).mock.calls.length).toBe(calls.detail);
  });

  it("스크롤 위치를 기억했다가 돌아오면 되돌린다", async () => {
    const { leave, back } = renderSwitchable();
    search("바람의검객#KR1");
    await waitFor(() => expect(rows()).toHaveLength(10));
    const main = screen.getByRole("main");
    main.scrollTop = 240;
    leave();
    expect(useSearchStore.getState().scrollTop).toBe(240);
    back();
    await waitFor(() => expect(screen.getByRole("main").scrollTop).toBe(240));
  });

  it("새로고침 버튼은 그 소환사를 다시 불러온다", async () => {
    renderSwitchable();
    expect(screen.queryByRole("button", { name: "새로고침" })).not.toBeInTheDocument();
    search("바람의검객#KR1");
    await waitFor(() => expect(rows()).toHaveLength(10));
    const summonerCalls = vi.mocked(searchApi.summoner).mock.calls.length;
    const matchesCalls = vi.mocked(searchApi.matches).mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: "새로고침" }));
    await waitFor(() =>
      expect(vi.mocked(searchApi.summoner).mock.calls.length).toBe(summonerCalls + 1),
    );
    await waitFor(() =>
      expect(vi.mocked(searchApi.matches).mock.calls.length).toBeGreaterThan(matchesCalls),
    );
  });
});
