import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "./App";
import { useConnectionStore } from "./features/connection/store";
import { useNavigationStore } from "./features/navigation/store";
import { appVersion, lcu, onLcuEvent, onLcuStatus } from "./lib/tauri";

vi.mock("./lib/tauri", () => ({
  lcu: {
    status: vi.fn(),
    currentSummoner: vi.fn(),
    rankedStats: vi.fn(),
  },
  onLcuStatus: vi.fn(),
  onLcuEvent: vi.fn(),
  appVersion: vi.fn(),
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
  useNavigationStore.getState().reset();
  vi.mocked(appVersion).mockResolvedValue("0.1.0");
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

  it("메인(홈)에는 비보증 문구와 정보 버튼이 없다", () => {
    renderApp();
    expect(screen.queryByText(KO_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByText(EN_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "정보" })).not.toBeInTheDocument();
  });
});

describe("왼쪽 메뉴", () => {
  const PAGES = ["전적", "룬", "검색", "설정"] as const;

  it("처음은 홈이 선택돼 있다", () => {
    renderApp();
    const nav = screen.getByRole("navigation", { name: "주요 메뉴" });
    expect(within(nav).getByRole("button", { name: "홈" })).toHaveAttribute("aria-current", "page");
    for (const name of PAGES) {
      expect(within(nav).getByRole("button", { name })).not.toHaveAttribute("aria-current");
    }
  });

  it.each(PAGES)("%s 버튼을 누르면 그 화면으로 바뀐다", (name) => {
    renderApp();
    const button = screen.getByRole("button", { name });
    fireEvent.click(button);
    expect(screen.getByRole("heading", { level: 1, name })).toBeInTheDocument();
    expect(button).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "홈" })).not.toHaveAttribute("aria-current");
  });

  it("홈으로 돌아오면 다시 홈 화면", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "전적" }));
    fireEvent.click(screen.getByRole("button", { name: "홈" }));
    expect(screen.getByRole("status")).toHaveTextContent("롤 클라이언트를 기다리는 중");
  });
});

describe("홈", () => {
  it("연결 전에는 대기 화면만 있고 자리 카드는 없다", () => {
    renderApp();
    expect(screen.getByRole("status")).toHaveTextContent("롤 클라이언트를 기다리는 중");
    expect(screen.queryByRole("region", { name: "빠른 설정" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "최근 전적" })).not.toBeInTheDocument();
  });

  it("연결되면 내 정보·빠른 설정·최근 전적 카드", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    expect(await screen.findByText("Hide on bush")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "홈" })).toBeInTheDocument();

    const quick = screen.getByRole("region", { name: "빠른 설정" });
    expect(quick).toHaveTextContent("준비 중이에요");
    for (const name of ["자동 수락", "룬 자동 적용", "게임 잡힘 알림"]) {
      expect(within(quick).getByRole("switch", { name })).toBeDisabled();
    }
    expect(screen.getByRole("region", { name: "최근 전적" })).toHaveTextContent("준비 중이에요");
  });
});

describe("빈 화면들", () => {
  it.each(["전적", "룬"])("%s 는 준비 중", (name) => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name }));
    expect(screen.getByRole("main")).toHaveTextContent("준비 중이에요");
  });

  it("검색은 정식 키 승인 뒤에 열린다고 알린다", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "검색" }));
    expect(screen.getByRole("main")).toHaveTextContent("Riot 정식 API 키 승인 후 열려요");
  });
});

describe("설정", () => {
  function openSettings() {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
  }

  it("기능 토글은 아직 비활성", () => {
    openSettings();
    const features = screen.getByRole("region", { name: "기능" });
    for (const name of ["자동 수락", "룬 자동 적용", "스펠 자동 적용", "알림"]) {
      expect(within(features).getByRole("switch", { name })).toBeDisabled();
    }
  });

  it("정보에 앱 버전과 비보증 문구(한국어·영어)", async () => {
    openSettings();
    const about = screen.getByRole("region", { name: "정보" });
    expect(await within(about).findByText("0.1.0")).toBeInTheDocument();
    expect(about).toHaveTextContent(KO_TEXT);
    expect(about).toHaveTextContent(EN_TEXT);
  });
});
