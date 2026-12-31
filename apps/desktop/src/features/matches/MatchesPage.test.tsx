import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { matchesApi, onMatchesChanged } from "../../lib/tauri";
import { useConnectionStore } from "../connection/store";
import { DETAIL, match } from "./fixtures";
import { searchConfig } from "../../lib/search-config";
import { useNavigationStore } from "../navigation/store";
import { useKnownPlayersStore } from "../search/known-players";
import { MatchesPage } from "./MatchesPage";

vi.mock("../../lib/search-config", () => ({ searchConfig: vi.fn() }));

vi.mock("../../lib/tauri", () => ({
  matchesApi: { recent: vi.fn(), detail: vi.fn() },
  onMatchesChanged: vi.fn(),
}));

const NOW = Date.UTC(2026, 11, 30, 12, 0, 0);
const HOUR = 3_600_000;

const MATCHES = [
  match({ gameId: 1, createdAt: NOW - 3 * HOUR }),
  match({
    gameId: 2,
    createdAt: NOW - 5 * HOUR,
    result: "loss",
    championId: 134,
    championName: "신드라",
    kills: 1,
    deaths: 3,
    assists: 1,
    kda: "0.67",
  }),
  match({ gameId: 3, createdAt: NOW - 26 * HOUR, result: "remake", queueName: "자유 랭크" }),
];

let changed: (() => void) | null = null;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MatchesPage />
    </QueryClientProvider>,
  );
}

/** 경기 줄만 (안쪽 아이템 칸 li 는 빼고) */
function rows() {
  return Array.from(screen.getByRole("list", { name: "최근 경기" }).children) as HTMLElement[];
}

function rowButton(index: number) {
  return within(rows()[index] as HTMLElement).getAllByRole("button")[0] as HTMLElement;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.mocked(matchesApi.recent).mockResolvedValue(MATCHES);
  vi.mocked(matchesApi.detail).mockResolvedValue(DETAIL);
  vi.mocked(onMatchesChanged).mockImplementation((handler) => {
    changed = handler as () => void;
    return () => {};
  });
  useConnectionStore.setState({ status: "connected" });
  vi.mocked(searchConfig).mockReturnValue({ enabled: true, apiBase: "http://localhost:3900" });
  useNavigationStore.getState().reset();
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  changed = null;
});

describe("전적 목록", () => {
  it("불러오는 동안 스켈레톤", () => {
    vi.mocked(matchesApi.recent).mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByLabelText("전적 불러오는 중")).toBeInTheDocument();
  });

  it("못 불러오면 안내와 다시 시도", async () => {
    vi.mocked(matchesApi.recent).mockRejectedValueOnce({ kind: "unavailable", message: "x" });
    renderPage();
    expect(await screen.findByText("전적을 불러오지 못했어요")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    await screen.findByRole("list", { name: "최근 경기" });
    expect(matchesApi.recent).toHaveBeenCalledTimes(2);
  });

  it("0판이면 빈 상태", async () => {
    vi.mocked(matchesApi.recent).mockResolvedValue([]);
    renderPage();
    expect(await screen.findByText("최근 경기가 없어요")).toBeInTheDocument();
  });

  it("위 요약: 승패·승률(다시하기 제외), 많이 한 챔피언, KDA 평균", async () => {
    renderPage();
    const summary = await screen.findByRole("region", { name: "최근 전적 요약" });
    expect(summary).toHaveTextContent("최근 3판");
    expect(summary).toHaveTextContent("1승 1패");
    expect(summary).toHaveTextContent("50%");
    const champions = within(summary).getByRole("list", { name: "많이 한 챔피언" });
    expect(within(champions).getAllByRole("listitem")).toHaveLength(2);
    // 다시하기 판은 챔피언 판수에서도 뺀다
    expect(within(champions).getAllByRole("listitem")[0]).toHaveTextContent("1판 100%");
    expect(summary).toHaveTextContent("KDA");
  });

  it("한 줄: 결과·큐·상대 시간·게임 시간, 레벨, KDA, CS, 아이템 7칸", async () => {
    renderPage();
    await screen.findByRole("list", { name: "최근 경기" });
    const [win, loss, remake] = rows() as [HTMLElement, HTMLElement, HTMLElement];
    expect(win).toHaveTextContent("승리");
    expect(win).toHaveTextContent("솔로 랭크");
    expect(win).toHaveTextContent("3시간 전");
    expect(win).toHaveTextContent("28:10");
    expect(win).toHaveTextContent("16");
    expect(win).toHaveTextContent("9 / 2 / 11");
    expect(win).toHaveTextContent("10.00");
    expect(win).toHaveTextContent("CS 231 (8.2)");
    expect(within(win).getByRole("list", { name: "아이템" }).children).toHaveLength(7);
    expect(within(win).getAllByTestId("empty-item")).toHaveLength(4);
    expect(within(win).getByRole("img", { name: "아리" })).toHaveAttribute(
      "src",
      "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/103.png",
    );
    expect(win.firstElementChild).toHaveClass("bg-air-win-bg");
    expect(loss).toHaveTextContent("패배");
    expect(loss.firstElementChild).toHaveClass("bg-air-loss-bg");
    expect(remake).toHaveTextContent("다시하기");
    expect(remake).toHaveTextContent("1일 전");
  });

  it("누르면 바로 아래 상세, 한 번에 하나", async () => {
    renderPage();
    await screen.findByRole("list", { name: "최근 경기" });
    fireEvent.click(rowButton(0));
    expect(rowButton(0)).toHaveAttribute("aria-expanded", "true");
    expect(matchesApi.detail).toHaveBeenCalledWith(1);
    const detail = await within(rows()[0] as HTMLElement).findByRole("region", {
      name: "경기 상세",
    });
    const [ours, theirs] = await within(detail).findAllByRole("table");
    expect(ours).toHaveAccessibleName("우리 팀 · 승리");
    expect(theirs).toHaveAccessibleName("상대 팀 · 패배");
    // 5명 + 머리줄
    expect(within(ours as HTMLElement).getAllByRole("row")).toHaveLength(6);
    const me = within(ours as HTMLElement).getByRole("row", { current: true });
    expect(me).toHaveTextContent("Hide on bush#KR1");
    expect(within(theirs as HTMLElement).getAllByRole("row")[1]).toHaveTextContent("플레이어5");
    // 피해량 막대: 그 판 최대값 기준
    const bars = within(ours as HTMLElement).getAllByRole("meter");
    expect(bars[1]).toHaveAttribute("aria-valuenow", "3000");
    expect(bars[1]?.firstElementChild).toHaveStyle({ width: "10%" });

    fireEvent.click(rowButton(1));
    expect(rowButton(0)).toHaveAttribute("aria-expanded", "false");
    expect(rowButton(1)).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(matchesApi.detail).toHaveBeenCalledWith(2));
    expect(screen.getAllByRole("region", { name: "경기 상세" })).toHaveLength(1);

    fireEvent.click(rowButton(1));
    expect(rowButton(1)).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: "경기 상세" })).not.toBeInTheDocument();
  });

  it("상세에 나온 사람(태그 있는 사람, 나 빼고)을 '같이 한 게임'으로 기억한다", async () => {
    useKnownPlayersStore.setState({ players: [] });
    renderPage();
    await screen.findByRole("list", { name: "최근 경기" });
    fireEvent.click(rowButton(0));
    await within(rows()[0] as HTMLElement).findAllByRole("table");
    const players = useKnownPlayersStore.getState().players;
    expect(players.find((p) => p.riotId === "플레이어2#KR1")).toMatchObject({
      source: "played",
      championId: 102,
    });
    expect(players.some((p) => p.riotId.startsWith("Hide on bush"))).toBe(false);
    // 태그 없는 사람(예전 소환사 이름)은 빼고
    expect(players.some((p) => p.riotId.startsWith("플레이어1#"))).toBe(false);
  });

  it("상세의 이름#태그를 누르면 소환사 검색으로 (태그 없는 사람·나는 글자 그대로)", async () => {
    renderPage();
    await screen.findByRole("list", { name: "최근 경기" });
    fireEvent.click(rowButton(0));
    const [ours] = await within(rows()[0] as HTMLElement).findAllByRole("table");
    // 태그 없는 사람(예전 이름)과 나(Hide on bush)는 버튼이 아니다
    expect(within(ours as HTMLElement).queryByRole("button", { name: /플레이어1/ })).toBeNull();
    expect(within(ours as HTMLElement).queryByRole("button", { name: /Hide on bush/ })).toBeNull();
    fireEvent.click(within(ours as HTMLElement).getByRole("button", { name: "플레이어2#KR1" }));
    expect(useNavigationStore.getState()).toMatchObject({
      page: "search",
      pendingSearch: "플레이어2#KR1",
    });
  });

  it("검색이 꺼진 빌드(배포 앱)에서는 이름이 버튼이 아니다", async () => {
    vi.mocked(searchConfig).mockReturnValue({ enabled: false, apiBase: "" });
    renderPage();
    await screen.findByRole("list", { name: "최근 경기" });
    fireEvent.click(rowButton(0));
    const [ours] = await within(rows()[0] as HTMLElement).findAllByRole("table");
    expect(within(ours as HTMLElement).getByText("플레이어2#KR1")).toBeInTheDocument();
    expect(within(ours as HTMLElement).queryByRole("button", { name: "플레이어2#KR1" })).toBeNull();
  });

  it("상세를 못 불러오면 그 자리에 안내", async () => {
    vi.mocked(matchesApi.detail).mockRejectedValue({ kind: "unavailable", message: "x" });
    renderPage();
    await screen.findByRole("list", { name: "최근 경기" });
    fireEvent.click(rowButton(0));
    expect(await screen.findByText("경기 상세를 불러오지 못했어요")).toBeInTheDocument();
  });

  it("게임이 끝나면(matches://changed) 목록을 다시 불러온다", async () => {
    renderPage();
    await screen.findByRole("list", { name: "최근 경기" });
    vi.mocked(matchesApi.recent).mockResolvedValue([
      match({ gameId: 9, createdAt: NOW }),
      ...MATCHES,
    ]);
    act(() => changed?.());
    await waitFor(() => expect(rows()).toHaveLength(4));
    expect(rows()[0]).toHaveTextContent("방금 전");
  });
});
