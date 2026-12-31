import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "./App";
import { useConnectionStore } from "./features/connection/store";
import { useNavigationStore } from "./features/navigation/store";
import { DEFAULT_SETTINGS } from "@lol-air/shared";
import {
  appVersion,
  lcu,
  onChampSelectChanged,
  onLcuEvent,
  onLcuStatus,
  onSettingsChanged,
  runesApi,
  settingsApi,
} from "./lib/tauri";

vi.mock("./lib/tauri", () => ({
  lcu: {
    status: vi.fn(),
    currentSummoner: vi.fn(),
    rankedStats: vi.fn(),
  },
  onLcuStatus: vi.fn(),
  onLcuEvent: vi.fn(),
  appVersion: vi.fn(),
  settingsApi: { get: vi.fn(), update: vi.fn() },
  onSettingsChanged: vi.fn(),
  onReadyCheck: vi.fn(() => () => {}),
  runesApi: { champSelect: vi.fn(), apply: vi.fn() },
  onChampSelectChanged: vi.fn(),
  onRunesApplied: vi.fn(() => () => {}),
}));

const INACTIVE_CHAMP_SELECT = {
  active: false,
  championId: null,
  championName: null,
  position: null,
  locked: false,
  recommendations: [],
  appliedIndex: null,
  error: null,
};

const rune = (id: number, name: string) => ({ id, name, iconUrl: `https://cdn.test/${id}.png` });

function recommendation(index: number, keystone: [number, string], primary: [number, string]) {
  return {
    index,
    keystone: rune(...keystone),
    primaryStyle: rune(...primary),
    subStyle: rune(8200, "마법"),
    perks: [
      rune(...keystone),
      rune(8126, "비열한 한 방"),
      rune(8138, "사냥의 증표"),
      rune(8135, "보물 사냥꾼"),
      rune(8226, "마나순환 팔찌"),
      rune(8210, "깨달음"),
      rune(5008, "적응형 능력치"),
      rune(5008, "적응형 능력치"),
      rune(5001, "체력 증가"),
    ],
    applicable: true,
  };
}

const ARI_CHAMP_SELECT = {
  active: true,
  championId: 103,
  championName: "아리",
  position: "middle",
  locked: true,
  recommendations: [
    recommendation(0, [8112, "감전"], [8100, "지배"]),
    recommendation(1, [8214, "콩콩이 소환"], [8200, "마법"]),
    recommendation(2, [8369, "선제공격"], [8300, "영감"]),
  ],
  appliedIndex: null,
  error: null,
};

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
let emitSettings: (payload: unknown) => void = () => {};
let emitChampSelect: (payload: unknown) => void = () => {};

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
  vi.mocked(settingsApi.get).mockResolvedValue(DEFAULT_SETTINGS);
  vi.mocked(settingsApi.update).mockImplementation(async (patch) => ({
    autoAccept: { ...DEFAULT_SETTINGS.autoAccept, ...patch.autoAccept },
    matchFoundNotify: { ...DEFAULT_SETTINGS.matchFoundNotify, ...patch.matchFoundNotify },
    runeAutoApply: { ...DEFAULT_SETTINGS.runeAutoApply, ...patch.runeAutoApply },
  }));
  vi.mocked(runesApi.champSelect).mockResolvedValue(INACTIVE_CHAMP_SELECT);
  vi.mocked(runesApi.apply).mockResolvedValue("LOL.AIR 아리");
  vi.mocked(onChampSelectChanged).mockImplementation((handler) => {
    emitChampSelect = handler;
    return () => {};
  });
  vi.mocked(onSettingsChanged).mockImplementation((handler) => {
    emitSettings = handler;
    return () => {};
  });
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
    const toggle = await within(quick).findByRole("switch", { name: "자동 수락" });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(within(quick).getByRole("switch", { name: "게임 잡힘 알림" })).toBeEnabled();
    expect(within(quick).getByRole("switch", { name: "룬 자동 적용" })).toBeEnabled();
    expect(screen.getByRole("region", { name: "최근 전적" })).toHaveTextContent("준비 중이에요");
  });
});

describe("빈 화면들", () => {
  it.each(["전적"])("%s 는 연결 후 준비 중", async (name) => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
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

  it("자동 수락·게임 잡힘 알림·룬 자동 적용은 동작하고 스펠은 아직 비활성", async () => {
    openSettings();
    const features = screen.getByRole("region", { name: "기능" });
    const toggle = await within(features).findByRole("switch", { name: "자동 수락" });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(within(features).getByRole("switch", { name: "게임 잡힘 알림" })).toBeEnabled();
    expect(features).toHaveTextContent(
      "게임이 잡히면 3초 뒤 자동으로 수락해요. 그 전에 직접 수락하거나 거절하면 그대로 둬요.",
    );
    expect(within(features).getByText("3초 뒤")).toBeInTheDocument();
    expect(within(features).getByRole("switch", { name: "룬 자동 적용" })).toBeEnabled();
    expect(within(features).getByRole("switch", { name: "스펠 자동 적용" })).toBeDisabled();
  });

  it("정보에 앱 버전과 비보증 문구(한국어·영어)", async () => {
    openSettings();
    const about = screen.getByRole("region", { name: "정보" });
    expect(await within(about).findByText("0.1.0")).toBeInTheDocument();
    expect(about).toHaveTextContent(KO_TEXT);
    expect(about).toHaveTextContent(EN_TEXT);
  });
});

describe("매칭 설정", () => {
  async function quickSettings() {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    const quick = await screen.findByRole("region", { name: "빠른 설정" });
    const toggle = await within(quick).findByRole("switch", { name: "자동 수락" });
    // 설정을 받기 전에는 비활성
    await waitFor(() => expect(toggle).toBeEnabled());
    return quick;
  }

  it("저장된 설정을 보여 주고, 자동 수락은 3초 뒤라고 작게 알린다", async () => {
    const quick = await quickSettings();
    expect(within(quick).getByRole("switch", { name: "자동 수락" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    expect(within(quick).getByRole("switch", { name: "게임 잡힘 알림" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(within(quick).getByText("3초 뒤")).toBeInTheDocument();
    expect(within(quick).queryByRole("radiogroup")).not.toBeInTheDocument();
  });

  it("자동 수락을 켜면 update_settings 를 부른다", async () => {
    const quick = await quickSettings();
    fireEvent.click(within(quick).getByRole("switch", { name: "자동 수락" }));
    await waitFor(() =>
      expect(settingsApi.update).toHaveBeenCalledWith({ autoAccept: { enabled: true } }),
    );
    await waitFor(() =>
      expect(within(quick).getByRole("switch", { name: "자동 수락" })).toHaveAttribute(
        "aria-checked",
        "true",
      ),
    );
  });

  it("게임 잡힘 알림을 끈다", async () => {
    const quick = await quickSettings();
    fireEvent.click(within(quick).getByRole("switch", { name: "게임 잡힘 알림" }));
    await waitFor(() =>
      expect(settingsApi.update).toHaveBeenCalledWith({ matchFoundNotify: { enabled: false } }),
    );
  });

  it("settings://changed 가 오면 화면이 따라 바뀐다", async () => {
    const quick = await quickSettings();
    act(() =>
      emitSettings({
        autoAccept: { enabled: true },
        matchFoundNotify: { enabled: false },
        runeAutoApply: { enabled: true },
      }),
    );
    // 쿼리 갱신은 다음 틱에 화면에 반영된다
    await waitFor(() =>
      expect(within(quick).getByRole("switch", { name: "자동 수락" })).toHaveAttribute(
        "aria-checked",
        "true",
      ),
    );
    expect(within(quick).getByRole("switch", { name: "게임 잡힘 알림" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });
});

describe("추천 룬", () => {
  async function connectedHome(view: unknown = ARI_CHAMP_SELECT) {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    vi.mocked(runesApi.champSelect).mockResolvedValue(view);
    renderApp();
    return screen.findByRole("region", { name: "추천 룬 · 아리 미드" });
  }

  it("챔피언 선택 중이 아니면 홈에 카드가 없다", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
    expect(screen.queryByRole("region", { name: /추천 룬/ })).not.toBeInTheDocument();
  });

  it("챔피언 선택 중이면 홈 맨 위에 추천 3개", async () => {
    const card = await connectedHome();
    const buttons = within(card).getAllByRole("button");
    expect(buttons).toHaveLength(3);
    expect(buttons[0]).toHaveTextContent("감전");
    expect(buttons[1]).toHaveTextContent("콩콩이 소환");
    expect(buttons[2]).toHaveTextContent("선제공격");
  });

  it("누르면 apply_rune_page 에 번호를 보낸다", async () => {
    const card = await connectedHome();
    fireEvent.click(within(card).getByRole("button", { name: /콩콩이 소환/ }));
    await waitFor(() => expect(runesApi.apply).toHaveBeenCalledWith(1));
  });

  it("적용된 추천에 적용됨 표시", async () => {
    const card = await connectedHome({ ...ARI_CHAMP_SELECT, appliedIndex: 0 });
    const [first, second] = within(card).getAllByRole("button");
    expect(first).toHaveTextContent("적용됨");
    expect(first).toHaveAttribute("aria-pressed", "true");
    expect(second).not.toHaveTextContent("적용됨");
  });

  it("칸이 가득 차면 안내 한 줄", async () => {
    const card = await connectedHome({
      ...ARI_CHAMP_SELECT,
      error: {
        kind: "pagesFull",
        message:
          "룬 페이지 칸이 가득 찼어요. 클라이언트에서 페이지 하나를 지우면 LOL.AIR가 쓸 수 있어요.",
      },
    });
    expect(card).toHaveTextContent(
      "룬 페이지 칸이 가득 찼어요. 클라이언트에서 페이지 하나를 지우면 LOL.AIR가 쓸 수 있어요.",
    );
  });

  it("champselect://changed 가 오면 카드가 나타난다", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
    act(() => emitChampSelect(ARI_CHAMP_SELECT));
    expect(await screen.findByRole("region", { name: "추천 룬 · 아리 미드" })).toBeInTheDocument();
  });

  it("룬 화면: 챔피언 선택 전에는 안내", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "룬" }));
    expect(
      await screen.findByText("챔피언 선택이 시작되면 추천 룬이 여기 나와요"),
    ).toBeInTheDocument();
  });

  it("룬 화면: 챔피언 선택 중이면 9개 룬까지 자세히", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    vi.mocked(runesApi.champSelect).mockResolvedValue(ARI_CHAMP_SELECT);
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "룬" }));
    const card = await screen.findByRole("region", { name: "추천 룬 · 아리 미드" });
    const lists = within(card).getAllByRole("list", { name: /룬 9개/ });
    expect(lists).toHaveLength(3);
    expect(within(lists[0] as HTMLElement).getAllByRole("listitem")).toHaveLength(9);
  });

  it("룬 자동 적용을 끈다", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    const quick = await screen.findByRole("region", { name: "빠른 설정" });
    const toggle = within(quick).getByRole("switch", { name: "룬 자동 적용" });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(settingsApi.update).toHaveBeenCalledWith({ runeAutoApply: { enabled: false } }),
    );
  });
});

describe("연결이 필요한 메뉴", () => {
  const NEEDS_CONNECTION = ["전적", "룬"] as const;
  const ALWAYS = ["홈", "검색", "설정"] as const;
  const HINT = "롤 클라이언트에 연결되면 쓸 수 있어요";
  const NOT_CONNECTED = "롤을 켜면 여기에 나와요";

  function navButton(name: string) {
    return within(screen.getByRole("navigation", { name: "주요 메뉴" })).getByRole("button", {
      name,
    });
  }

  it("연결 전에는 전적·룬이 흐리고 이유를 설명한다", () => {
    renderApp();
    for (const name of NEEDS_CONNECTION) {
      const button = navButton(name);
      expect(button).toHaveAttribute("data-needs-connection", "true");
      expect(button).toHaveAccessibleDescription(HINT);
      expect(button).not.toHaveAttribute("aria-disabled");
      expect(button).toBeEnabled();
    }
    for (const name of ALWAYS) {
      expect(navButton(name)).not.toHaveAttribute("data-needs-connection");
      expect(navButton(name)).not.toHaveAccessibleDescription(HINT);
    }
  });

  it("연결되면 원래대로", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
    for (const name of NEEDS_CONNECTION) {
      expect(navButton(name)).not.toHaveAttribute("data-needs-connection");
      expect(navButton(name)).not.toHaveAccessibleDescription(HINT);
    }
  });

  it.each(NEEDS_CONNECTION)("연결 전 %s 화면은 롤을 켜라는 빈 상태", (name) => {
    renderApp();
    fireEvent.click(navButton(name));
    expect(screen.getByRole("heading", { level: 1, name })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent(NOT_CONNECTED);
    expect(screen.getByRole("main")).not.toHaveTextContent("준비 중이에요");
  });

  it("연결 후 룬 화면은 원래 빈 상태", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
    fireEvent.click(navButton("룬"));
    expect(
      await screen.findByText("챔피언 선택이 시작되면 추천 룬이 여기 나와요"),
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).not.toHaveTextContent(NOT_CONNECTED);
  });

  it("끊기면 그 화면에 머물며 빈 상태로 바뀐다", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    vi.mocked(runesApi.champSelect).mockResolvedValue(ARI_CHAMP_SELECT);
    renderApp();
    await screen.findByText("Hide on bush");
    fireEvent.click(navButton("룬"));
    await screen.findByRole("region", { name: "추천 룬 · 아리 미드" });

    act(() => emitStatus("disconnected"));
    expect(screen.getByRole("heading", { level: 1, name: "룬" })).toBeInTheDocument();
    expect(navButton("룬")).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("main")).toHaveTextContent(NOT_CONNECTED);
    expect(screen.queryByRole("region", { name: /추천 룬/ })).not.toBeInTheDocument();
  });
});
