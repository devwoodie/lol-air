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
  runesApi: { champSelect: vi.fn(), apply: vi.fn(), styles: vi.fn() },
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
  spells: null,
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

const SHARD_SLOTS = [
  {
    kind: "statMod",
    perks: [rune(5008, "적응형 능력치"), rune(5005, "공격 속도"), rune(5007, "스킬 가속")],
  },
  {
    kind: "statMod",
    perks: [rune(5008, "적응형 능력치"), rune(5010, "이동 속도"), rune(5001, "체력 증가")],
  },
  { kind: "statMod", perks: [rune(5011, "체력"), rune(5013, "강인함"), rune(5001, "체력 증가")] },
];

const RUNE_STYLES = [
  {
    id: 8100,
    name: "지배",
    iconUrl: null,
    slots: [
      {
        kind: "keystone",
        perks: [rune(8112, "감전"), rune(8128, "어둠의 수확"), rune(9923, "칼날비")],
      },
      {
        kind: "regular",
        perks: [rune(8126, "비열한 한 방"), rune(8139, "피의 맛"), rune(8143, "돌발 일격")],
      },
      {
        kind: "regular",
        perks: [rune(8137, "육감"), rune(8138, "사냥의 증표"), rune(8141, "깊은 와드")],
      },
      {
        kind: "regular",
        perks: [
          rune(8135, "보물 사냥꾼"),
          rune(8105, "끈질긴 사냥꾼"),
          rune(8106, "궁극의 사냥꾼"),
        ],
      },
      ...SHARD_SLOTS,
    ],
  },
  {
    id: 8200,
    name: "마법",
    iconUrl: null,
    slots: [
      { kind: "keystone", perks: [rune(8214, "콩콩이 소환"), rune(8229, "신비로운 유성")] },
      {
        kind: "regular",
        perks: [
          rune(8224, "액시옴 비전 마법사"),
          rune(8226, "마나순환 팔찌"),
          rune(8275, "빛의 망토"),
        ],
      },
      {
        kind: "regular",
        perks: [rune(8210, "깨달음"), rune(8234, "기민함"), rune(8233, "절대 집중")],
      },
      {
        kind: "regular",
        perks: [rune(8237, "주문 작열"), rune(8232, "물 위를 걷는 자"), rune(8236, "폭풍의 결집")],
      },
      ...SHARD_SLOTS,
    ],
  },
];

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
  spells: null,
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
    flashKey: patch.flashKey ?? DEFAULT_SETTINGS.flashKey,
  }));
  vi.mocked(runesApi.champSelect).mockResolvedValue(INACTIVE_CHAMP_SELECT);
  vi.mocked(runesApi.apply).mockResolvedValue("LOL.AIR 아리");
  vi.mocked(runesApi.styles).mockResolvedValue(RUNE_STYLES);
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

    expect(within(solo).getByAltText("골드 엠블럼")).toHaveAttribute(
      "src",
      "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-shared-components/global/default/gold.png",
    );

    const flex = screen.getByRole("region", { name: "자유 랭크" });
    expect(within(flex).getByText("Unranked")).toHaveClass("text-sm", "font-semibold");
    expect(flex).toHaveTextContent("이번 시즌 기록이 없어요");
    expect(flex).not.toHaveTextContent("언랭크");
    expect(flex).not.toHaveTextContent("LP");
    expect(within(flex).getByAltText("Unranked 엠블럼")).toHaveAttribute(
      "src",
      "https://raw.communitydragon.org/latest/plugins/rcp-fe-lol-shared-components/global/default/unranked.png",
    );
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
  const PAGES = ["검색", "전적", "룬", "설정"] as const;

  function navButtons() {
    return within(screen.getByRole("navigation", { name: "주요 메뉴" }))
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label"));
  }

  async function renderConnected() {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
  }

  it("처음은 홈이 선택돼 있다", async () => {
    await renderConnected();
    const nav = screen.getByRole("navigation", { name: "주요 메뉴" });
    expect(within(nav).getByRole("button", { name: "홈" })).toHaveAttribute("aria-current", "page");
    for (const name of PAGES) {
      expect(within(nav).getByRole("button", { name })).not.toHaveAttribute("aria-current");
    }
  });

  it("순서는 홈 → 검색 → 전적 → 룬, 설정은 맨 아래", async () => {
    await renderConnected();
    expect(navButtons()).toEqual(["홈", "검색", "전적", "룬", "설정"]);
  });

  it.each(PAGES)("%s 버튼을 누르면 그 화면으로 바뀐다", async (name) => {
    await renderConnected();
    const button = screen.getByRole("button", { name });
    fireEvent.click(button);
    expect(screen.getByRole("heading", { level: 1, name })).toBeInTheDocument();
    expect(button).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "홈" })).not.toHaveAttribute("aria-current");
  });

  it("홈으로 돌아오면 다시 홈 화면", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "검색" }));
    fireEvent.click(screen.getByRole("button", { name: "홈" }));
    expect(screen.getByRole("status")).toHaveTextContent("롤 클라이언트를 기다리는 중");
  });

  it("연결 전에는 전적·룬을 숨긴다 (홈·검색·설정만)", () => {
    renderApp();
    expect(navButtons()).toEqual(["홈", "검색", "설정"]);
    expect(screen.queryByRole("button", { name: "전적" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "룬" })).not.toBeInTheDocument();
  });

  it("연결되면 전적·룬이 나타나 누를 수 있고, 끊기면 다시 숨는다", async () => {
    renderApp();
    await waitFor(() => expect(onLcuStatus).toHaveBeenCalled());
    act(() => emitStatus("connected"));
    expect(navButtons()).toEqual(["홈", "검색", "전적", "룬", "설정"]);
    fireEvent.click(screen.getByRole("button", { name: "룬" }));
    expect(screen.getByRole("heading", { level: 1, name: "룬" })).toBeInTheDocument();
    act(() => emitStatus("disconnected"));
    expect(navButtons()).toEqual(["홈", "검색", "설정"]);
  });

  it.each(["전적", "룬"])("%s 화면에 있다가 끊기면 홈으로", async (name) => {
    await renderConnected();
    fireEvent.click(screen.getByRole("button", { name }));
    expect(screen.getByRole("heading", { level: 1, name })).toBeInTheDocument();
    act(() => emitStatus("disconnected"));
    expect(screen.getByRole("button", { name: "홈" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("status")).toHaveTextContent("롤 클라이언트를 기다리는 중");
  });

  it("검색·설정에 있을 때 끊기면 그대로", async () => {
    await renderConnected();
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
    act(() => emitStatus("disconnected"));
    expect(screen.getByRole("heading", { level: 1, name: "설정" })).toBeInTheDocument();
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

  it("자동 수락·게임 잡힘 알림·룬 자동 적용이 동작하고 점멸 위치를 고른다", async () => {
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
    expect(within(features).queryByRole("switch", { name: /스펠/ })).not.toBeInTheDocument();
    expect(within(features).getByRole("radiogroup", { name: "점멸 위치" })).toBeInTheDocument();
  });

  it("제목과 내용이 같은 가운데 칸에 있다", () => {
    openSettings();
    const column = screen.getByRole("heading", { level: 1, name: "설정" }).parentElement;
    expect(column).toHaveClass("mx-auto", "w-full", "max-w-xl");
    expect(column).toContainElement(screen.getByRole("region", { name: "기능" }));
    expect(column).toContainElement(screen.getByRole("region", { name: "정보" }));
  });

  it("다른 화면은 좁은 칸을 쓰지 않는다", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "검색" }));
    const column = screen.getByRole("heading", { level: 1, name: "검색" }).parentElement;
    expect(column).not.toHaveClass("max-w-xl");
  });

  it("정보에 버전 줄이 보인다", async () => {
    openSettings();
    const about = screen.getByRole("region", { name: "정보" });
    expect(within(about).getByText("버전")).toBeVisible();
    expect(await within(about).findByText("0.1.0")).toBeVisible();
  });

  it("법적 고지는 기본 접힘, 누르면 한국어·영어 문구가 펼쳐지고 다시 누르면 접힌다", () => {
    openSettings();
    const about = screen.getByRole("region", { name: "정보" });
    const toggle = within(about).getByRole("button", { name: "법적 고지" });
    const panelId = toggle.getAttribute("aria-controls") as string;
    const panel = document.getElementById(panelId);

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(panel).not.toBeVisible();
    expect(within(about).queryByText(KO_TEXT)).not.toBeVisible();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(panel).toBeVisible();
    expect(within(about).getByText(KO_TEXT)).toBeVisible();
    expect(within(about).getByText(EN_TEXT)).toBeVisible();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(panel).not.toBeVisible();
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
        flashKey: "keep",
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

describe("룬 화면 (챔피언 선택 중)", () => {
  /** 챔피언 선택 중이면 룬 화면으로 자동 이동한다 */
  async function runesScreen(view: unknown = ARI_CHAMP_SELECT) {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    vi.mocked(runesApi.champSelect).mockResolvedValue(view);
    renderApp();
    return screen.findByRole("radiogroup", { name: "룬 선택" });
  }

  const radios = (group: HTMLElement) => within(group).getAllByRole("radio");

  it("머리줄: 룬 · 챔피언 포지션 + 적용될 페이지 이름", async () => {
    await runesScreen();
    expect(screen.getByRole("heading", { level: 1, name: "룬 · 아리 미드" })).toBeInTheDocument();
    expect(screen.getByText("LOL.AIR 아리")).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("LOL.AIR 아리 페이지에 적용돼요");
    expect(screen.getByRole("button", { name: "룬" })).toHaveAttribute("aria-current", "page");
  });

  it("추천 3개를 한 줄 카드로, 배지는 추천 1·2·3", async () => {
    const group = await runesScreen();
    const cards = radios(group);
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent("감전");
    expect(cards[0]).toHaveTextContent("지배 · 마법");
    expect(cards[1]).toHaveTextContent("콩콩이 소환");
    expect(cards[2]).toHaveTextContent("선제공격");
    expect(cards.map((card) => card.textContent?.match(/추천 \d/)?.[0])).toEqual([
      "추천 1",
      "추천 2",
      "추천 3",
    ]);
    for (const card of cards) expect(card).toHaveAttribute("aria-checked", "false");
  });

  it("누르면 apply_rune_page 에 번호를 보낸다", async () => {
    const group = await runesScreen();
    fireEvent.click(within(group).getByRole("radio", { name: /콩콩이 소환/ }));
    await waitFor(() => expect(runesApi.apply).toHaveBeenCalledWith(1));
  });

  it("적용된 카드는 aria-checked 와 적용됨 배지", async () => {
    const group = await runesScreen({ ...ARI_CHAMP_SELECT, appliedIndex: 0 });
    const [first, second] = radios(group);
    expect(first).toHaveAttribute("aria-checked", "true");
    expect(first).toHaveTextContent("적용됨");
    expect(first).not.toHaveTextContent("추천 1");
    expect(second).toHaveAttribute("aria-checked", "false");
    expect(second).toHaveTextContent("추천 2");
  });

  it("칸이 가득 차면 머리줄 아래 안내 한 줄", async () => {
    await runesScreen({
      ...ARI_CHAMP_SELECT,
      error: {
        kind: "pagesFull",
        message:
          "룬 페이지 칸이 가득 찼어요. 클라이언트에서 페이지 하나를 지우면 LOL.AIR가 쓸 수 있어요.",
      },
    });
    expect(
      screen.getByText(
        "룬 페이지 칸이 가득 찼어요. 클라이언트에서 페이지 하나를 지우면 LOL.AIR가 쓸 수 있어요.",
      ),
    ).toBeInTheDocument();
  });

  it("챔피언 선택이 시작되면 룬 화면으로 한 번 이동하고 홈에는 카드가 없다", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
    expect(screen.queryByRole("radiogroup", { name: "룬 선택" })).not.toBeInTheDocument();
    act(() => emitChampSelect(ARI_CHAMP_SELECT));
    expect(await screen.findByRole("radiogroup", { name: "룬 선택" })).toBeInTheDocument();

    // 사용자가 홈으로 가면 그대로 둔다 (홈에는 추천 카드 없음)
    fireEvent.click(screen.getByRole("button", { name: "홈" }));
    act(() => emitChampSelect({ ...ARI_CHAMP_SELECT, appliedIndex: 0 }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "홈" })).toHaveAttribute("aria-current", "page"),
    );
    expect(screen.queryByRole("radiogroup", { name: "룬 선택" })).not.toBeInTheDocument();
  });

  it("챔피언 선택이 끝나면 화면은 그대로, 빈 상태로", async () => {
    await runesScreen();
    act(() => emitChampSelect(INACTIVE_CHAMP_SELECT));
    expect(
      await screen.findByText("챔피언 선택이 시작되면 추천 룬이 여기 나와요"),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "룬" })).toBeInTheDocument();
  });

  it("지금 스펠 D·F 를 구조 카드 아래에", async () => {
    await runesScreen({
      ...ARI_CHAMP_SELECT,
      spells: { d: rune(14, "점화"), f: rune(4, "점멸") },
    });
    const spells = screen.getByRole("list", { name: "지금 스펠" });
    const [d, f] = within(spells).getAllByRole("listitem");
    expect(d).toHaveTextContent("D");
    expect(d).toHaveTextContent("점화");
    expect(f).toHaveTextContent("F");
    expect(f).toHaveTextContent("점멸");
    expect(screen.queryByRole("button", { name: /프리셋/ })).not.toBeInTheDocument();
  });

  it("룬 자동 적용을 끈다", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    const quick = await screen.findByRole("region", { name: "빠른 설정" });
    const toggle = within(quick).getByRole("switch", { name: "룬 자동 적용" });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(within(quick).queryByRole("switch", { name: /스펠/ })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(settingsApi.update).toHaveBeenCalledWith({ runeAutoApply: { enabled: false } }),
    );
  });
});

describe("룬 구조", () => {
  async function runeTree(view: unknown) {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    vi.mocked(runesApi.champSelect).mockResolvedValue(view);
    renderApp();
    await screen.findByRole("radiogroup", { name: "룬 선택" });
    return screen.findByRole("region", { name: "룬 구조" });
  }

  function cell(tree: HTMLElement, name: string) {
    return within(tree).getByRole("listitem", { name });
  }

  const columns = (tree: HTMLElement) =>
    within(tree)
      .getAllByRole("group")
      .map((column) => column.getAttribute("aria-label"));

  it("적용된 카드의 구조를 주 룬·보조 룬·파편 3열로", async () => {
    const tree = await runeTree({ ...ARI_CHAMP_SELECT, appliedIndex: 0 });
    expect(columns(tree)).toEqual(["주 룬 · 지배", "보조 룬 · 마법", "파편"]);
    expect(cell(tree, "감전")).toHaveAttribute("data-selected", "true");
    expect(cell(tree, "어둠의 수확")).toHaveAttribute("data-selected", "false");
    expect(cell(tree, "마나순환 팔찌")).toHaveAttribute("data-selected", "true");
  });

  it("보조·파편 열은 핵심 줄 자리를 비워 일반 줄이 주 룬과 가로로 맞는다", async () => {
    const tree = await runeTree({ ...ARI_CHAMP_SELECT, appliedIndex: 0 });
    const [primary, secondary, shards] = within(tree).getAllByRole("group");
    // 열마다 머리 + 핵심 줄(또는 빈 자리) + 3줄
    for (const column of [primary, secondary, shards]) {
      expect((column as HTMLElement).children).toHaveLength(5);
    }
    expect(within(secondary as HTMLElement).getByTestId("keystone-spacer")).toBeInTheDocument();
    expect(within(shards as HTMLElement).getByTestId("keystone-spacer")).toBeInTheDocument();
  });

  it("룬 위에 이름 툴팁", async () => {
    const tree = await runeTree({ ...ARI_CHAMP_SELECT, appliedIndex: 0 });
    expect(within(cell(tree, "어둠의 수확")).getByRole("tooltip")).toHaveTextContent("어둠의 수확");
  });

  it("다른 카드가 적용되면 구조도 그 카드로 바뀐다", async () => {
    const tree = await runeTree({ ...ARI_CHAMP_SELECT, appliedIndex: 0 });
    act(() => emitChampSelect({ ...ARI_CHAMP_SELECT, appliedIndex: 1 }));
    await waitFor(() => expect(columns(tree)[0]).toBe("주 룬 · 마법"));
    expect(cell(tree, "콩콩이 소환")).toHaveAttribute("data-selected", "true");
  });

  it("적용된 카드가 없으면 맨 앞 카드의 구조", async () => {
    const tree = await runeTree(ARI_CHAMP_SELECT);
    expect(columns(tree)[0]).toBe("주 룬 · 지배");
  });
});

describe("요청 중 클릭 (커서 깜빡임 없이 중복만 막기)", () => {
  it("룬 카드 적용 중에는 disabled 대신 aria-busy, 다시 눌러도 한 번만 요청", async () => {
    vi.mocked(runesApi.apply).mockReturnValue(new Promise(() => {}));
    vi.mocked(lcu.status).mockResolvedValue("connected");
    vi.mocked(runesApi.champSelect).mockResolvedValue(ARI_CHAMP_SELECT);
    renderApp();
    const group = await screen.findByRole("radiogroup", { name: "룬 선택" });
    const aery = within(group).getByRole("radio", { name: /콩콩이 소환/ });
    const electrocute = within(group).getByRole("radio", { name: /감전/ });

    fireEvent.click(aery);
    await waitFor(() => expect(aery).toHaveAttribute("aria-busy", "true"));
    fireEvent.click(aery);
    fireEvent.click(electrocute);

    expect(runesApi.apply).toHaveBeenCalledTimes(1);
    expect(aery).toBeEnabled();
    expect(electrocute).toBeEnabled();
    expect(electrocute).not.toHaveAttribute("aria-busy", "true");
  });

  it("적용할 수 없는 룬만 진짜 비활성", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    vi.mocked(runesApi.champSelect).mockResolvedValue({
      ...ARI_CHAMP_SELECT,
      recommendations: [
        { ...recommendation(0, [8112, "감전"], [8100, "지배"]), applicable: false },
        recommendation(1, [8214, "콩콩이 소환"], [8200, "마법"]),
      ],
    });
    renderApp();
    const group = await screen.findByRole("radiogroup", { name: "룬 선택" });
    expect(within(group).getByRole("radio", { name: /감전/ })).toBeDisabled();
    expect(within(group).getByRole("radio", { name: /콩콩이 소환/ })).toBeEnabled();
  });
});

describe("룬 화면 (챔피언 선택 밖)", () => {
  it("빈 상태 안내, 프리셋 목록은 없다", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    fireEvent.click(await screen.findByRole("button", { name: "룬" }));
    expect(
      await screen.findByText("챔피언 선택이 시작되면 추천 룬이 여기 나와요"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "내 프리셋" })).not.toBeInTheDocument();
  });
});

describe("점멸 위치", () => {
  it("설정 화면에서 그대로·D·F 중 고른다 (기본 그대로)", async () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
    const flash = screen.getByRole("radiogroup", { name: "점멸 위치" });
    await waitFor(() =>
      expect(within(flash).getByRole("radio", { name: "그대로" })).toHaveAttribute(
        "aria-checked",
        "true",
      ),
    );
    fireEvent.click(within(flash).getByRole("radio", { name: "D" }));
    await waitFor(() => expect(settingsApi.update).toHaveBeenCalledWith({ flashKey: "D" }));
  });
});
