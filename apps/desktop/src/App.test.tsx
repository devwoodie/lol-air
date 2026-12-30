import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "./App";
import { useConnectionStore } from "./features/connection/store";
import { lcu, onLcuEvent, onLcuStatus } from "./lib/tauri";

vi.mock("./lib/tauri", () => ({
  lcu: {
    status: vi.fn(),
    currentSummoner: vi.fn(),
    rankedStats: vi.fn(),
  },
  onLcuStatus: vi.fn(),
  onLcuEvent: vi.fn(),
}));

const SUMMONER = {
  gameName: "Hide on bush",
  tagLine: "KR1",
  profileIconId: 6,
  summonerLevel: 712,
  puuid: "p",
};

const RANKED = {
  solo: { tier: "GOLD", division: "II", leaguePoints: 45, wins: 12, losses: 10 },
  flex: { tier: null, division: null, leaguePoints: 0, wins: 0, losses: 0 },
};

let emitStatus: (payload: unknown) => void = () => {};
let emitEvent: (payload: unknown) => void = () => {};

function renderApp() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useConnectionStore.getState().reset();
  vi.mocked(lcu.status).mockResolvedValue("waiting");
  vi.mocked(lcu.currentSummoner).mockResolvedValue(SUMMONER);
  vi.mocked(lcu.rankedStats).mockResolvedValue(RANKED);
  vi.mocked(onLcuStatus).mockImplementation((handler) => {
    emitStatus = handler;
    return () => {};
  });
  vi.mocked(onLcuEvent).mockImplementation((handler) => {
    emitEvent = handler;
    return () => {};
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("연결 상태별 화면", () => {
  it("대기 중이면 로고와 대기 문구", async () => {
    renderApp();
    expect(screen.getByRole("status")).toHaveTextContent("롤 클라이언트를 기다리는 중");
    await waitFor(() => expect(lcu.status).toHaveBeenCalled());
    expect(lcu.currentSummoner).not.toHaveBeenCalled();
  });

  it("연결되면 프로필과 솔로·자유 랭크 카드", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();

    expect(await screen.findByText("Hide on bush")).toBeInTheDocument();
    expect(screen.getByText("#KR1")).toBeInTheDocument();
    expect(screen.getByText("레벨 712")).toBeInTheDocument();

    const solo = screen.getByRole("region", { name: "솔로 랭크" });
    expect(solo).toHaveTextContent("골드 2");
    expect(solo).toHaveTextContent("45 LP");
    expect(solo).toHaveTextContent("12승 10패");
    expect(solo).toHaveTextContent("55%");

    const flex = screen.getByRole("region", { name: "자유 랭크" });
    expect(flex).toHaveTextContent("배치 전");
    expect(flex).not.toHaveTextContent("LP");
  });

  it("불러오는 동안 카드 모양 자리 표시", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    vi.mocked(lcu.currentSummoner).mockReturnValue(new Promise(() => {}));
    renderApp();
    expect(await screen.findByLabelText("소환사 정보를 불러오는 중")).toBeInTheDocument();
  });

  it("lcu://status 이벤트로 화면이 바뀐다", async () => {
    renderApp();
    await waitFor(() => expect(onLcuStatus).toHaveBeenCalled());
    act(() => emitStatus("connected"));
    expect(await screen.findByText("Hide on bush")).toBeInTheDocument();

    act(() => emitStatus("disconnected"));
    expect(screen.getByRole("status")).toHaveTextContent("롤 클라이언트를 기다리는 중");
  });

  it("소환사 이벤트가 오면 다시 불러온다", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
    expect(lcu.currentSummoner).toHaveBeenCalledTimes(1);

    act(() =>
      emitEvent({ uri: "/lol-summoner/v1/current-summoner", eventType: "Update", data: {} }),
    );
    await waitFor(() => expect(lcu.currentSummoner).toHaveBeenCalledTimes(2));
    expect(lcu.rankedStats).toHaveBeenCalledTimes(1);
  });

  it("이미지를 못 받으면 회색 자리로 바꾼다", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");

    const icon = screen.getByAltText("프로필 아이콘");
    fireEvent.error(icon);
    expect(screen.queryByAltText("프로필 아이콘")).not.toBeInTheDocument();
    expect(screen.getByTestId("profile-icon-fallback")).toBeInTheDocument();
  });
});

const KO_TEXT = /보증을 받지 않았으며/;
const EN_TEXT = /LOL\.AIR isn't endorsed by Riot Games/;

function openInfo() {
  const button = screen.getByRole("button", { name: "정보" });
  fireEvent.click(button);
  return button;
}

describe("App", () => {
  it("가운데에 움직이는 로고를 보여 준다", () => {
    renderApp();
    const heading = screen.getByRole("heading", { name: "LOL.AIR" });
    const logo = heading.querySelector("svg");
    expect(logo).not.toBeNull();
    expect(logo?.querySelector(".animate-logo-wind")).not.toBeNull();
  });

  it("연결 대기 상태를 두 줄로 알린다", () => {
    renderApp();
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("롤 클라이언트를 기다리는 중");
    expect(status).toHaveTextContent("League of Legends를 켜면 자동으로 연결돼요");
  });

  it("메인 화면에는 비보증 문구가 없다", () => {
    renderApp();
    expect(screen.queryByText(KO_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByText(EN_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("정보 버튼을 누르면 한국어·영어 비보증 문구를 대화상자로 보여 준다", () => {
    renderApp();
    openInfo();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveTextContent(KO_TEXT);
    expect(dialog).toHaveTextContent(EN_TEXT);
  });

  it("열리면 닫기 버튼에 포커스가 가고, 닫으면 정보 버튼으로 돌아온다", () => {
    renderApp();
    const trigger = openInfo();
    const close = screen.getByRole("button", { name: "닫기" });
    expect(close).toHaveFocus();
    fireEvent.click(close);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("ESC 로 닫힌다", () => {
    renderApp();
    openInfo();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("바깥을 누르면 닫히고, 안쪽을 누르면 닫히지 않는다", () => {
    renderApp();
    openInfo();
    fireEvent.mouseDown(screen.getByRole("dialog"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByTestId("dialog-backdrop"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
