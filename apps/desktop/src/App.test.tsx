import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "./App";
import { playChime, primeAudio } from "./lib/chime";
import { useConnectionStore } from "./features/connection/store";
import { useNavigationStore } from "./features/navigation/store";
import { DEFAULT_SETTINGS } from "@lol-air/shared";
import { DETAIL, match } from "./features/matches/fixtures";
import {
  championApi,
  gameVersion,
  lcu,
  legalApi,
  matchesApi,
  onChampSelectChanged,
  onLcuEvent,
  onLcuStatus,
  onReadyCheck,
  onSettingsChanged,
  onSettingsLock,
  runesApi,
  settingsApi,
} from "./lib/tauri";

vi.mock("./lib/chime", () => ({ playChime: vi.fn(), primeAudio: vi.fn() }));
vi.mock("./lib/search-config", () => ({
  searchConfig: () => ({ enabled: true, apiBase: "http://localhost:3900" }),
}));

vi.mock("./lib/tauri", () => ({
  lcu: {
    status: vi.fn(),
    currentSummoner: vi.fn(),
    rankedStats: vi.fn(),
  },
  onLcuStatus: vi.fn(),
  onLcuEvent: vi.fn(),
  updaterApi: {
    status: vi.fn(async () => ({
      enabled: false,
      currentVersion: "0.1.0",
      readyVersion: null,
      checking: false,
      upToDate: false,
    })),
    check: vi.fn(),
    install: vi.fn(),
  },
  onUpdateChanged: vi.fn(() => () => {}),
  settingsApi: { get: vi.fn(), update: vi.fn(), locked: vi.fn(async () => false) },
  onSettingsLock: vi.fn(),
  onSettingsChanged: vi.fn(),
  onReadyCheck: vi.fn(),
  gameVersion: vi.fn(),
  runesApi: { champSelect: vi.fn(), apply: vi.fn(), styles: vi.fn() },
  onChampSelectChanged: vi.fn(),
  championApi: {
    details: vi.fn(),
    itemBuild: vi.fn(),
    record: vi.fn(async () => ({ games: 0, wins: 0, losses: 0, kda: null })),
  },
  queueSearchApi: { current: vi.fn(async () => null) },
  onQueueSearch: vi.fn(() => () => {}),
  matchesApi: { recent: vi.fn(async () => []), detail: vi.fn() },
  searchApi: { summoner: vi.fn(), matches: vi.fn(), detail: vi.fn() },
  releaseNotesApi: { list: vi.fn(), openReleasesPage: vi.fn() },
  legalApi: { open: vi.fn() },
  autostartApi: {
    get: vi.fn(async () => ({ enabled: false, available: false })),
    set: vi.fn(),
  },
  onMatchesChanged: vi.fn(() => () => {}),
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
  map: "summonersRift",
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

const AHRI_DETAILS = {
  id: 103,
  name: "아리",
  title: "구미호",
  alias: "Ahri",
  iconUrl: "https://cdn.test/champion-103.png",
  skills: [
    {
      key: "P",
      name: "정기 흡수",
      description: "미니언을 처치하면\n체력을 회복합니다.",
      iconUrl: null,
    },
    { key: "Q", name: "현혹의 구슬", description: "구슬을 던지고 다시 받습니다.", iconUrl: null },
    { key: "W", name: "여우불", description: "여우불을 만듭니다.", iconUrl: null },
    { key: "E", name: "매혹", description: "적을 홀립니다.", iconUrl: null },
    { key: "R", name: "혼령 질주", description: "전방으로 질주합니다.", iconUrl: null },
  ],
};

const AHRI_ITEMS = {
  starting: [
    [
      { item: rune(1056, "도란의 반지"), count: 1 },
      { item: rune(2003, "체력 물약"), count: 2 },
    ],
    [{ item: rune(2033, "부패 물약"), count: 1 }],
  ],
  stages: [
    [rune(6655, "루덴의 메아리"), rune(6653, "리안드리의 고통")],
    [rune(3020, "마법사의 신발")],
  ],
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
let eventHandlers: ((payload: unknown) => void)[] = [];
const emitEvent = (payload: unknown) => eventHandlers.forEach((handler) => handler(payload));
let emitSettings: (payload: unknown) => void = () => {};
let emitSettingsLock: (payload: unknown) => void = () => {};
let emitChampSelect: (payload: unknown) => void = () => {};
let emitReadyCheck: (payload: unknown) => void = () => {};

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
  vi.mocked(gameVersion).mockResolvedValue({ version: "16.24", latest: false });
  vi.mocked(onReadyCheck).mockImplementation((handler) => {
    emitReadyCheck = handler;
    return () => {};
  });
  vi.mocked(settingsApi.get).mockResolvedValue(DEFAULT_SETTINGS);
  vi.mocked(settingsApi.update).mockImplementation(async (patch) => ({
    autoAccept: { ...DEFAULT_SETTINGS.autoAccept, ...patch.autoAccept },
    matchFoundNotify: { ...DEFAULT_SETTINGS.matchFoundNotify, ...patch.matchFoundNotify },
    runeAutoApply: { ...DEFAULT_SETTINGS.runeAutoApply, ...patch.runeAutoApply },
    lpChangeNotify: { ...DEFAULT_SETTINGS.lpChangeNotify, ...patch.lpChangeNotify },
    matchFoundSound: patch.matchFoundSound ?? DEFAULT_SETTINGS.matchFoundSound,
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
  vi.mocked(settingsApi.locked).mockResolvedValue(false);
  vi.mocked(onSettingsLock).mockImplementation((handler) => {
    emitSettingsLock = handler;
    return () => {};
  });
  vi.mocked(lcu.status).mockResolvedValue("waiting");
  vi.mocked(lcu.currentSummoner).mockResolvedValue(SUMMONER);
  vi.mocked(lcu.rankedStats).mockResolvedValue(RANKED);
  vi.mocked(onLcuStatus).mockImplementation((handler) => {
    emitStatus = handler;
    return () => {};
  });
  eventHandlers = [];
  vi.mocked(onLcuEvent).mockImplementation((handler) => {
    eventHandlers.push(handler);
    return () => {
      eventHandlers = eventHandlers.filter((h) => h !== handler);
    };
  });
  vi.mocked(championApi.details).mockResolvedValue(AHRI_DETAILS);
  vi.mocked(championApi.itemBuild).mockResolvedValue(AHRI_ITEMS);
  vi.mocked(matchesApi.recent).mockResolvedValue([]);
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
  const PAGES = ["소환사 검색", "전적", "설정"] as const;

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

  it("순서는 홈 → 검색 → 선택 챔피언 → 전적, 설정은 맨 아래", async () => {
    await renderConnected();
    expect(navButtons()).toEqual(["홈", "소환사 검색", "선택 챔피언", "전적", "설정"]);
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
    fireEvent.click(screen.getByRole("button", { name: "소환사 검색" }));
    fireEvent.click(screen.getByRole("button", { name: "홈" }));
    expect(screen.getByRole("status")).toHaveTextContent("롤 클라이언트를 기다리는 중");
  });

  it("연결 전에는 선택 챔피언·전적을 숨긴다 (홈·소환사 검색·설정만)", () => {
    renderApp();
    expect(navButtons()).toEqual(["홈", "소환사 검색", "설정"]);
  });

  it("연결되면 나타나고, 끊기면 다시 숨는다", async () => {
    renderApp();
    await waitFor(() => expect(onLcuStatus).toHaveBeenCalled());
    act(() => emitStatus("connected"));
    expect(navButtons()).toEqual(["홈", "소환사 검색", "선택 챔피언", "전적", "설정"]);
    act(() => emitStatus("disconnected"));
    expect(navButtons()).toEqual(["홈", "소환사 검색", "설정"]);
  });

  it("전적 화면에 있다가 끊기면 홈으로", async () => {
    await renderConnected();
    fireEvent.click(screen.getByRole("button", { name: "전적" }));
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
    expect(within(quick).getByRole("switch", { name: "룬/스펠 자동 적용" })).toBeEnabled();
    expect(
      await within(screen.getByRole("region", { name: "최근 전적" })).findByText(
        "최근 경기가 없어요",
      ),
    ).toBeInTheDocument();
  });
});

describe("홈 글라스 칸", () => {
  it("내 소환사 칸만 대표 색 유리 바탕, 빠른 설정·랭크 카드는 그대로", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    const card = (await screen.findByText(SUMMONER.gameName)).closest(".rounded-xl");
    expect(card).toHaveClass("from-air-accent/20", "backdrop-blur-md");
    expect(card).not.toHaveClass("bg-air-surface");
    expect(screen.getByRole("region", { name: "빠른 설정" })).toHaveClass("bg-air-surface");
    const rank = screen.getByText("솔로 랭크").closest(".rounded-xl");
    expect(rank).toHaveClass("bg-air-surface");
  });
});

describe("홈 최근 전적", () => {
  const HOUR = 3_600_000;
  const recent = (count: number) =>
    Array.from({ length: count }, (_, index) =>
      match({
        gameId: 100 + index,
        createdAt: Date.now() - (index + 3) * HOUR,
        result: index % 2 === 0 ? "win" : "loss",
        spells: [rune(4, "점멸"), rune(14, "점화")],
        keystone: rune(8112, "감전"),
        subStyle: rune(8200, "마법"),
      }),
    );

  async function homeCard() {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
    return screen.getByRole("region", { name: "최근 전적" });
  }

  function homeRows(card: HTMLElement) {
    return Array.from(
      within(card).getByRole("list", { name: "최근 경기" }).children,
    ) as HTMLElement[];
  }

  it("최근 5판을 전적 화면과 같은 줄로 (스펠·룬·아이템 포함), 위에 20판 요약", async () => {
    vi.mocked(matchesApi.recent).mockResolvedValue(recent(8));
    const card = await homeCard();
    await within(card).findByRole("list", { name: "최근 경기" });
    const rows = homeRows(card);
    expect(rows).toHaveLength(5);
    const first = rows[0] as HTMLElement;
    expect(first).toHaveTextContent("승리");
    expect(first).toHaveTextContent("솔로 랭크");
    expect(first).toHaveTextContent("28:10");
    expect(first).toHaveTextContent("16");
    expect(first).toHaveTextContent("9 / 2 / 11");
    expect(first).toHaveTextContent("10.00");
    expect(first).toHaveTextContent("CS 231 (8.2)");
    expect(first).toHaveTextContent("3시간 전");
    expect(within(first).getByRole("img", { name: "아리" })).toBeInTheDocument();
    expect(within(first).getByRole("list", { name: "아이템" }).children).toHaveLength(7);
    expect(within(first).getAllByTestId("empty-item")).toHaveLength(4);
    for (const name of ["점멸", "점화", "감전", "마법"]) {
      expect(within(first).getByRole("img", { name })).toBeInTheDocument();
    }
    // 홈 줄은 펼치지 않는다
    expect(within(first).getByRole("button")).not.toHaveAttribute("aria-expanded");
    expect(rows[1]).toHaveTextContent("패배");
    expect(within(card).getByLabelText("최근 8판 요약")).toHaveTextContent("4승 4패");
    expect(within(card).getByLabelText("최근 8판 요약")).toHaveTextContent("50%");
  });

  it("전체 보기는 전적 메뉴로", async () => {
    vi.mocked(matchesApi.recent).mockResolvedValue(recent(2));
    const card = await homeCard();
    fireEvent.click(within(card).getByRole("button", { name: "전체 보기" }));
    expect(screen.getByRole("heading", { level: 1, name: "전적" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "전적" })).toHaveAttribute("aria-current", "page");
  });

  it("줄을 누르면 전적 메뉴에서 그 경기를 펼친 상태로", async () => {
    vi.mocked(matchesApi.recent).mockResolvedValue(recent(5));
    vi.mocked(matchesApi.detail).mockResolvedValue(DETAIL);
    const card = await homeCard();
    await within(card).findByRole("list", { name: "최근 경기" });
    fireEvent.click(within(homeRows(card)[2] as HTMLElement).getByRole("button"));
    expect(screen.getByRole("heading", { level: 1, name: "전적" })).toBeInTheDocument();
    const list = await screen.findByRole("list", { name: "최근 경기" });
    const buttons = Array.from(list.children).map(
      (row) => within(row as HTMLElement).getAllByRole("button")[0],
    );
    expect(buttons[2]).toHaveAttribute("aria-expanded", "true");
    expect(buttons.filter((b) => b?.getAttribute("aria-expanded") === "true")).toHaveLength(1);
    await waitFor(() => expect(matchesApi.detail).toHaveBeenCalledWith(102));
    // 한 번만 펼친다: 홈으로 갔다가 메뉴로 다시 오면 닫힌 상태
    fireEvent.click(screen.getByRole("button", { name: "홈" }));
    fireEvent.click(screen.getByRole("button", { name: "전적" }));
    const again = await screen.findByRole("list", { name: "최근 경기" });
    expect(within(again).queryAllByRole("button", { expanded: true })).toHaveLength(0);
  });

  it("불러오는 동안 스켈레톤 5줄", async () => {
    vi.mocked(matchesApi.recent).mockReturnValue(new Promise(() => {}));
    const card = await homeCard();
    expect(within(card).getByLabelText("최근 전적 불러오는 중").children).toHaveLength(5);
  });

  it("0판이면 빈 상태", async () => {
    vi.mocked(matchesApi.recent).mockResolvedValue([]);
    const card = await homeCard();
    expect(await within(card).findByText("최근 경기가 없어요")).toBeInTheDocument();
    expect(within(card).queryByText("준비 중이에요")).not.toBeInTheDocument();
  });

  it("못 불러오면 한 줄 안내와 다시 시도", async () => {
    vi.mocked(matchesApi.recent).mockRejectedValueOnce({ kind: "unavailable", message: "x" });
    const card = await homeCard();
    expect(await within(card).findByText("전적을 불러오지 못했어요")).toBeInTheDocument();
    vi.mocked(matchesApi.recent).mockResolvedValue(recent(1));
    fireEvent.click(within(card).getByRole("button", { name: "다시 시도" }));
    await within(card).findByRole("list", { name: "최근 경기" });
  });
});

describe("빈 화면들", () => {
  it("전적은 연결 후 내 최근 경기(없으면 빈 상태)", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
    fireEvent.click(screen.getByRole("button", { name: "전적" }));
    expect(await screen.findByText("최근 경기가 없어요")).toBeInTheDocument();
  });

  it("검색은 롤 연결 없이도 열린다 (검색창)", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "소환사 검색" }));
    expect(screen.getByRole("combobox", { name: "소환사 검색" })).toBeInTheDocument();
  });
});

describe("설정", () => {
  function openSettings() {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
  }

  it("자동 수락·게임 잡힘 알림·룬/스펠 자동 적용이 동작하고 점멸 위치를 고른다", async () => {
    openSettings();
    const features = screen.getByRole("region", { name: "기능" });
    const toggle = await within(features).findByRole("switch", { name: "자동 수락" });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(within(features).getByRole("switch", { name: "게임 잡힘 알림" })).toBeEnabled();
    expect(features).toHaveTextContent(
      "게임이 잡히면 3초 뒤 자동으로 수락해요. 그 전에 직접 수락하거나 거절하면 그대로 둬요.",
    );
    expect(within(features).getByText("3초 뒤")).toBeInTheDocument();
    expect(within(features).getByRole("switch", { name: "룬/스펠 자동 적용" })).toBeEnabled();
    // 스펠만 따로 켜고 끄는 스위치는 없다
    expect(within(features).getAllByRole("switch", { name: /스펠/ })).toHaveLength(1);
    expect(within(features).getByRole("radiogroup", { name: "점멸 위치" })).toBeInTheDocument();
  });

  it("LP 변화 알림: 기본 켜짐, 끄면 저장", async () => {
    openSettings();
    const features = screen.getByRole("region", { name: "기능" });
    const toggle = await within(features).findByRole("switch", { name: "LP 변화 알림" });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(settingsApi.update).toHaveBeenCalledWith({ lpChangeNotify: { enabled: false } }),
    );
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
    fireEvent.click(screen.getByRole("button", { name: "소환사 검색" }));
    const column = screen.getByRole("heading", { level: 1, name: "소환사 검색" }).parentElement;
    expect(column).not.toHaveClass("max-w-xl");
  });

  it("정보에 버전 줄이 보인다", async () => {
    openSettings();
    const about = screen.getByRole("region", { name: "정보" });
    expect(within(about).getByText("앱 버전")).toBeVisible();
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
    // 이용약관·개인정보처리방침은 기본 브라우저로 (종류만 넘김, 주소는 Rust 에 고정)
    fireEvent.click(within(about).getByRole("button", { name: "이용약관" }));
    fireEvent.click(within(about).getByRole("button", { name: "개인정보처리방침" }));
    expect(legalApi.open).toHaveBeenNthCalledWith(1, "terms");
    expect(legalApi.open).toHaveBeenNthCalledWith(2, "privacy");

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

  it("LP 변화 알림도 홈에서 끄고, 큐를 돌리는 중에도 바꿀 수 있다", async () => {
    const quick = await quickSettings();
    expect(within(quick).getAllByRole("switch")).toHaveLength(4);
    act(() => emitSettingsLock(true));
    expect(await within(quick).findByText(LOCK_NOTICE)).toBeInTheDocument();
    const lp = within(quick).getByRole("switch", { name: "LP 변화 알림" });
    expect(lp).toHaveAttribute("aria-checked", "true");
    fireEvent.click(lp);
    await waitFor(() =>
      expect(settingsApi.update).toHaveBeenCalledWith({ lpChangeNotify: { enabled: false } }),
    );
  });

  const LOCKED_SWITCHES = ["자동 수락", "게임 잡힘 알림", "룬/스펠 자동 적용"];
  const LOCK_NOTICE = "게임이 시작되면 바꿀 수 있어요";

  it("큐를 돌리기 시작하면 세 스위치가 잠기고, 게임이 시작되면 풀린다", async () => {
    const quick = await quickSettings();
    expect(within(quick).queryByText(LOCK_NOTICE)).not.toBeInTheDocument();

    act(() => emitSettingsLock(true));
    expect(await within(quick).findByText(LOCK_NOTICE)).toBeInTheDocument();
    for (const name of LOCKED_SWITCHES) {
      expect(within(quick).getByRole("switch", { name })).toBeDisabled();
    }
    fireEvent.click(within(quick).getByRole("switch", { name: "자동 수락" }));
    expect(settingsApi.update).not.toHaveBeenCalled();

    act(() => emitSettingsLock(false));
    await waitFor(() =>
      expect(within(quick).getByRole("switch", { name: "자동 수락" })).toBeEnabled(),
    );
    expect(within(quick).queryByText(LOCK_NOTICE)).not.toBeInTheDocument();
  });

  it("큐를 돌리는 중에 앱을 켜도 설정 화면에서 잠겨 있고, 다른 설정은 바꿀 수 있다", async () => {
    vi.mocked(settingsApi.locked).mockResolvedValue(true);
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
    const features = screen.getByRole("region", { name: "기능" });
    expect(await within(features).findByText(LOCK_NOTICE)).toBeInTheDocument();
    await waitFor(() =>
      expect(within(features).getByRole("switch", { name: "LP 변화 알림" })).toBeEnabled(),
    );
    for (const name of LOCKED_SWITCHES) {
      expect(within(features).getByRole("switch", { name })).toBeDisabled();
    }
  });

  it("settings://changed 가 오면 화면이 따라 바뀐다", async () => {
    const quick = await quickSettings();
    act(() =>
      emitSettings({
        autoAccept: { enabled: true },
        matchFoundNotify: { enabled: false },
        runeAutoApply: { enabled: true },
        flashKey: "keep",
        lpChangeNotify: { enabled: true },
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

/** 연결 + 챔피언 선택(아리 확정) → 선택 챔피언 화면으로 자동 이동 */
async function championScreen(view: unknown = ARI_CHAMP_SELECT) {
  vi.mocked(lcu.status).mockResolvedValue("connected");
  vi.mocked(runesApi.champSelect).mockResolvedValue(view);
  renderApp();
  return screen.findByRole("heading", { level: 1, name: "아리" });
}

const tab = (name: string) => screen.getByRole("tab", { name });

describe("선택 챔피언 메뉴", () => {
  const TOOLTIP = "챔피언을 고르면 열려요";

  it("연결됐지만 아직 안 골랐으면 보이되 비활성(교차한 검 아이콘), 감싸는 요소의 툴팁", async () => {
    vi.mocked(lcu.status).mockResolvedValue("connected");
    renderApp();
    await screen.findByText("Hide on bush");
    const button = screen.getByRole("button", { name: "선택 챔피언" });
    expect(button).toBeDisabled();
    expect(button.querySelector("svg.lucide-swords")).not.toBeNull();
    const item = button.closest("li") as HTMLElement;
    expect(item).toHaveClass("group");
    expect(item).toHaveTextContent(TOOLTIP);
    fireEvent.click(button);
    expect(screen.getByRole("button", { name: "홈" })).toHaveAttribute("aria-current", "page");
  });

  it("고르면 메뉴가 챔피언 얼굴·이름으로 바뀌고 화면으로 한 번 이동", async () => {
    await championScreen();
    const button = screen.getByRole("button", { name: "아리" });
    expect(button).toBeEnabled();
    expect(button).toHaveAttribute("aria-current", "page");
    expect(button.querySelector("img")).toHaveAttribute(
      "src",
      "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/103.png",
    );
    expect(button.closest("li")).toHaveTextContent("아리");
    expect(screen.queryByRole("button", { name: "선택 챔피언" })).not.toBeInTheDocument();
  });

  it("확정 전 고르려는 챔피언도 보여 준다", async () => {
    await championScreen({ ...ARI_CHAMP_SELECT, locked: false });
    expect(screen.getByRole("button", { name: "아리" })).toBeEnabled();
  });

  it("홈으로 가면 그대로 두고, 같은 챔피언 선택 중에는 다시 끌고 가지 않는다", async () => {
    await championScreen();
    fireEvent.click(screen.getByRole("button", { name: "홈" }));
    act(() => emitChampSelect({ ...ARI_CHAMP_SELECT, appliedIndex: 0 }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "홈" })).toHaveAttribute("aria-current", "page"),
    );
    expect(screen.queryByRole("radiogroup", { name: "룬 선택" })).not.toBeInTheDocument();
  });

  it("챔피언 선택이 끝나도 화면과 메뉴는 마지막 챔피언으로 남는다", async () => {
    await championScreen();
    act(() => emitChampSelect(INACTIVE_CHAMP_SELECT));
    expect(await screen.findByText("게임 중에는 룬을 바꿀 수 없어요")).toBeInTheDocument();
    expect(tab("룬·아이템")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { level: 1, name: "아리" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "아리" })).toBeEnabled();
  });

  it("다음 챔피언 선택에서 고른 새 챔피언으로 바뀐다", async () => {
    await championScreen();
    act(() => emitChampSelect(INACTIVE_CHAMP_SELECT));
    vi.mocked(championApi.details).mockResolvedValue({
      ...AHRI_DETAILS,
      id: 134,
      name: "신드라",
      title: "어둠의 여제",
    });
    act(() => emitChampSelect({ ...ARI_CHAMP_SELECT, championId: 134, championName: "신드라" }));
    expect(await screen.findByRole("button", { name: "신드라" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 1, name: "신드라" })).toBeInTheDocument();
  });

  it("롤 연결이 끊기면 초기화(메뉴 숨김, 홈으로)", async () => {
    await championScreen();
    act(() => emitStatus("disconnected"));
    expect(screen.queryByRole("button", { name: "아리" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "홈" })).toHaveAttribute("aria-current", "page");
    act(() => emitStatus("connected"));
    expect(screen.getByRole("button", { name: "선택 챔피언" })).toBeDisabled();
  });
});

describe("선택 챔피언 화면", () => {
  it("머리글: 얼굴·이름·칭호·포지션·상태", async () => {
    await championScreen();
    const header = screen.getByRole("region", { name: "선택 챔피언" });
    expect(header).toHaveTextContent("아리");
    expect(await within(header).findByText("구미호")).toBeInTheDocument();
    expect(within(header).getByText("미드")).toBeInTheDocument();
    expect(within(header).getByText("챔피언 선택 중")).toBeInTheDocument();
  });

  it("내 챔피언 기록: 그 챔피언·그 맵, 없으면 '최근 기록이 없어요'", async () => {
    vi.mocked(championApi.record).mockResolvedValue({ games: 5, wins: 3, losses: 2, kda: "3.2" });
    await championScreen();
    const header = screen.getByRole("region", { name: "선택 챔피언" });
    expect(await within(header).findByText("최근 5판 3승 2패 · KDA 3.2")).toBeInTheDocument();
    expect(championApi.record).toHaveBeenCalledWith(103, "summonersRift");
  });

  it("기록이 없으면 '최근 기록이 없어요', 칼바람은 칼바람 기록을 요청", async () => {
    vi.mocked(championApi.record).mockResolvedValue({ games: 0, wins: 0, losses: 0, kda: null });
    await championScreen({ ...ARI_CHAMP_SELECT, map: "howlingAbyss", position: null });
    const header = screen.getByRole("region", { name: "선택 챔피언" });
    expect(await within(header).findByText("최근 기록이 없어요")).toBeInTheDocument();
    expect(championApi.record).toHaveBeenCalledWith(103, "howlingAbyss");
  });

  it("칼바람이면 포지션 자리에 '칼바람 나락' 배지", async () => {
    await championScreen({ ...ARI_CHAMP_SELECT, map: "howlingAbyss", position: null });
    const header = screen.getByRole("region", { name: "선택 챔피언" });
    expect(within(header).getByText("칼바람 나락")).toBeInTheDocument();
    expect(within(header).queryByText("미드")).not.toBeInTheDocument();
  });

  it("증강 칼바람이면 '아수라장' 배지, 기록도 아수라장 것을 요청", async () => {
    await championScreen({ ...ARI_CHAMP_SELECT, map: "mayhem", position: null });
    const header = screen.getByRole("region", { name: "선택 챔피언" });
    expect(within(header).getByText("아수라장")).toBeInTheDocument();
    expect(championApi.record).toHaveBeenCalledWith(103, "mayhem");
  });

  it("탭은 룬·아이템(기본) | 스킬 두 개, 화살표로 옮긴다", async () => {
    await championScreen();
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["룬·아이템", "스킬"]);
    expect(tab("룬·아이템")).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(tab("룬·아이템"), { key: "ArrowRight" });
    expect(tab("스킬")).toHaveAttribute("aria-selected", "true");
    expect(tab("스킬")).toHaveFocus();
    fireEvent.keyDown(tab("스킬"), { key: "ArrowLeft" });
    expect(tab("룬·아이템")).toHaveAttribute("aria-selected", "true");
  });

  it("룬·아이템 탭은 한 화면에 룬(왼쪽)과 아이템(오른쪽)을 함께", async () => {
    await championScreen();
    const panel = screen.getByRole("tabpanel");
    const runes = within(panel).getByRole("region", { name: "룬" });
    const items = within(panel).getByRole("region", { name: "아이템" });
    expect(within(runes).getByRole("radiogroup", { name: "룬 선택" })).toBeInTheDocument();
    expect(await within(items).findByRole("list", { name: "시작 아이템" })).toBeInTheDocument();
    expect(within(items).getByRole("list", { name: "추천 순서" })).toBeInTheDocument();
    // 오른쪽 아이템 열만 넘치면 안쪽 스크롤
    expect(items).toHaveClass("overflow-y-auto");
  });

  it("게임이 시작돼도 같은 탭", async () => {
    await championScreen();
    act(() => emitChampSelect(INACTIVE_CHAMP_SELECT));
    await screen.findByText("게임 중에는 룬을 바꿀 수 없어요");
    expect(tab("룬·아이템")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "아이템" })).toBeInTheDocument();
  });

  it("게임이 시작되면 상태가 게임 중", async () => {
    await championScreen();
    act(() => emitChampSelect(INACTIVE_CHAMP_SELECT));
    act(() =>
      emitEvent({
        uri: "/lol-gameflow/v1/gameflow-phase",
        eventType: "Update",
        data: "InProgress",
      }),
    );
    expect(await screen.findByText("게임 중")).toBeInTheDocument();
  });
});

describe("게임이 끝나면 홈으로", () => {
  const phase = (data: string) =>
    act(() => emitEvent({ uri: "/lol-gameflow/v1/gameflow-phase", eventType: "Update", data }));
  const current = () => screen.getByRole("button", { name: "홈" });

  async function playUntilInGame() {
    await championScreen();
    act(() => emitChampSelect(INACTIVE_CHAMP_SELECT));
    phase("InProgress");
    await screen.findByText("게임 중");
  }

  it("선택 챔피언 화면이면 게임 끝 단계가 처음 올 때 홈으로", async () => {
    await playUntilInGame();
    phase("PreEndOfGame");
    await waitFor(() => expect(current()).toHaveAttribute("aria-current", "page"));
  });

  it("한 판에 한 번: 다시 선택 챔피언으로 가면 같은 게임 끝 단계에서는 그대로", async () => {
    await playUntilInGame();
    phase("WaitingForStats");
    await waitFor(() => expect(current()).toHaveAttribute("aria-current", "page"));
    fireEvent.click(screen.getByRole("button", { name: /아리|선택 챔피언/ }));
    phase("EndOfGame");
    expect(screen.getByRole("heading", { level: 1, name: "아리" })).toBeInTheDocument();
  });

  it("다른 메뉴를 보고 있었으면 그대로 둔다", async () => {
    await playUntilInGame();
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
    phase("EndOfGame");
    expect(screen.getByRole("button", { name: "설정" })).toHaveAttribute("aria-current", "page");
  });

  it("LP 가 바뀌면 최근 전적도 다시 받는다 (방금 끝난 경기가 늦게 올 수 있어서)", async () => {
    await playUntilInGame();
    phase("EndOfGame");
    await waitFor(() => expect(current()).toHaveAttribute("aria-current", "page"));
    const before = vi.mocked(matchesApi.recent).mock.calls.length;
    act(() =>
      emitEvent({ uri: "/lol-ranked/v1/current-ranked-stats", eventType: "Update", data: null }),
    );
    await waitFor(() =>
      expect(vi.mocked(matchesApi.recent).mock.calls.length).toBeGreaterThan(before),
    );
  });
});

describe("룬 탭", () => {
  const radios = () =>
    within(screen.getByRole("radiogroup", { name: "룬 선택" })).getAllByRole("radio");

  it("적용될 페이지 이름과 추천 3개 (추천 1·2·3 배지)", async () => {
    await championScreen();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("LOL.AIR 아리 페이지에 적용돼요");
    const cards = radios();
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent("감전");
    // 한 화면에 아이템과 같이 두므로 카드는 핵심 룬 아이콘 + 이름만(스타일 줄 없음)
    expect(cards[0]).not.toHaveTextContent("지배 · 마법");
    expect(cards.map((card) => card.textContent?.match(/추천 \d/)?.[0])).toEqual([
      "추천 1",
      "추천 2",
      "추천 3",
    ]);
  });

  it("누르면 apply_rune_page, 적용된 카드는 적용됨", async () => {
    await championScreen({ ...ARI_CHAMP_SELECT, appliedIndex: 0 });
    const [first, second] = radios();
    expect(first).toHaveAttribute("aria-checked", "true");
    expect(first).toHaveTextContent("적용됨");
    fireEvent.click(second as HTMLElement);
    await waitFor(() => expect(runesApi.apply).toHaveBeenCalledWith(1));
  });

  it("칸이 가득 차면 안내 한 줄", async () => {
    await championScreen({
      ...ARI_CHAMP_SELECT,
      error: { kind: "pagesFull", message: "룬 페이지 칸이 가득 찼어요." },
    });
    expect(screen.getByText("룬 페이지 칸이 가득 찼어요.")).toBeInTheDocument();
  });

  it("챔피언 선택이 끝나면 보기 전용: 안내가 바뀌고 눌러도 적용 안 됨, 적용됨 표시는 유지", async () => {
    await championScreen({ ...ARI_CHAMP_SELECT, appliedIndex: 0 });
    act(() => emitChampSelect(INACTIVE_CHAMP_SELECT));
    expect(await screen.findByText("게임 중에는 룬을 바꿀 수 없어요")).toBeInTheDocument();
    const [first, second] = radios();
    expect(first).toHaveAttribute("aria-checked", "true");
    expect(second).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(second as HTMLElement);
    expect(runesApi.apply).not.toHaveBeenCalled();
  });

  it("룬 구조 3열과 지금 스펠", async () => {
    await championScreen({
      ...ARI_CHAMP_SELECT,
      appliedIndex: 0,
      spells: { d: rune(14, "점화"), f: rune(4, "점멸") },
    });
    const tree = await screen.findByRole("region", { name: "룬 구조" });
    expect(
      within(tree)
        .getAllByRole("group")
        .map((column) => column.getAttribute("aria-label")),
    ).toEqual(["주 룬 · 지배", "보조 룬 · 마법", "파편"]);
    expect(within(tree).getByRole("listitem", { name: "감전" })).toHaveAttribute(
      "data-selected",
      "true",
    );
    expect(
      within(within(tree).getByRole("listitem", { name: "어둠의 수확" })).getByRole("tooltip"),
    ).toHaveTextContent("어둠의 수확");
    const spells = screen.getByRole("list", { name: "지금 스펠" });
    expect(spells).toHaveTextContent("점화");
    expect(spells).toHaveTextContent("점멸");
  });

  it("다른 카드가 적용되면 구조도 바뀐다", async () => {
    await championScreen({ ...ARI_CHAMP_SELECT, appliedIndex: 0 });
    const tree = await screen.findByRole("region", { name: "룬 구조" });
    act(() => emitChampSelect({ ...ARI_CHAMP_SELECT, appliedIndex: 1 }));
    await waitFor(() =>
      expect(within(tree).getAllByRole("group")[0]).toHaveAttribute("aria-label", "주 룬 · 마법"),
    );
  });

  it("적용 중 다시 눌러도 한 번만, disabled 대신 aria-busy", async () => {
    vi.mocked(runesApi.apply).mockReturnValue(new Promise(() => {}));
    await championScreen();
    const [electrocute, aery] = radios() as [HTMLElement, HTMLElement];
    fireEvent.click(aery);
    await waitFor(() => expect(aery).toHaveAttribute("aria-busy", "true"));
    fireEvent.click(aery);
    fireEvent.click(electrocute);
    expect(runesApi.apply).toHaveBeenCalledTimes(1);
    expect(aery).toBeEnabled();
  });

  it("적용할 수 없는 룬만 진짜 비활성", async () => {
    await championScreen({
      ...ARI_CHAMP_SELECT,
      recommendations: [
        { ...recommendation(0, [8112, "감전"], [8100, "지배"]), applicable: false },
        recommendation(1, [8214, "콩콩이 소환"], [8200, "마법"]),
      ],
    });
    const [first, second] = radios();
    expect(first).toBeDisabled();
    expect(second).toBeEnabled();
  });
});

describe("아이템 탭", () => {
  it("시작 아이템 조합(×2)과 추천 순서 단계, 툴팁, 출처", async () => {
    await championScreen();
    const starting = await screen.findByRole("list", { name: "시작 아이템" });
    const bundles = within(starting).getAllByRole("listitem", { name: /조합/ });
    expect(bundles).toHaveLength(2);
    expect(bundles[0]).toHaveTextContent("×2");
    expect(
      within(bundles[0] as HTMLElement).getByRole("tooltip", { name: "체력 물약" }),
    ).toBeInTheDocument();

    const stages = screen.getByRole("list", { name: "추천 순서" });
    const steps = within(stages).getAllByRole("listitem", { name: /단계/ });
    expect(steps.map((step) => step.getAttribute("aria-label"))).toEqual(["1단계", "2단계"]);
    expect(steps[0]).toHaveTextContent("루덴의 메아리");
    expect(screen.getByText("Riot 게임 속 추천 아이템이에요")).toBeInTheDocument();
    expect(championApi.itemBuild).toHaveBeenCalledWith(103, "middle", "summonersRift");
  });

  it("아이템 이름이 비어 오면 잠시 뒤 다시 받아 채운다", async () => {
    vi.mocked(championApi.itemBuild).mockResolvedValueOnce({ ...AHRI_ITEMS, namesReady: false });
    await championScreen();
    await waitFor(() => expect(championApi.itemBuild).toHaveBeenCalledTimes(2), {
      timeout: 4_500,
    });
  });

  it("칼바람이면 칼바람 추천을 포지션 없이 요청", async () => {
    await championScreen({ ...ARI_CHAMP_SELECT, map: "howlingAbyss", position: "middle" });
    await screen.findByRole("list", { name: "시작 아이템" });
    expect(championApi.itemBuild).toHaveBeenCalledWith(103, null, "howlingAbyss");
  });

  it("그 맵 추천이 없으면 '추천 아이템이 없어요'", async () => {
    vi.mocked(championApi.itemBuild).mockResolvedValue({ starting: [], stages: [] });
    await championScreen({ ...ARI_CHAMP_SELECT, map: "howlingAbyss", position: null });
    expect(await screen.findByText("추천 아이템이 없어요")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "시작 아이템" })).not.toBeInTheDocument();
  });

  it("못 받으면 빈 상태", async () => {
    vi.mocked(championApi.itemBuild).mockRejectedValue({
      kind: "itemsUnavailable",
      message: "추천 아이템을 불러오지 못했어요",
    });
    await championScreen();
    expect(await screen.findByText("추천 아이템을 불러오지 못했어요")).toBeInTheDocument();
  });
});

describe("스킬 탭", () => {
  it("패시브 + Q·W·E·R, 설명은 텍스트(줄바꿈 유지), 누르면 펼침", async () => {
    await championScreen();
    fireEvent.click(tab("스킬"));
    const list = await screen.findByRole("list", { name: "스킬" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((row) => row.querySelector("[data-key]")?.textContent)).toEqual([
      "P",
      "Q",
      "W",
      "E",
      "R",
    ]);
    expect(rows[0]).toHaveTextContent("정기 흡수");
    const toggle = within(rows[0] as HTMLElement).getByRole("button");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(within(rows[0] as HTMLElement).getByText(/미니언을 처치하면/)).toHaveClass(
      "whitespace-pre-line",
    );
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

describe("게임 잡힘 효과음", () => {
  const FOUND = { state: "InProgress", playerResponse: "None" };

  async function ready() {
    renderApp();
    await waitFor(() => expect(onReadyCheck).toHaveBeenCalled());
    // 설정을 아직 안 받았으면 기본값(게임 잡힘 알림 켜짐)으로 판단한다
  }

  it("찾음 이벤트에 한 번만 재생 (같은 수락 창에서 다시 와도)", async () => {
    await ready();
    act(() => emitReadyCheck(FOUND));
    act(() => emitReadyCheck(FOUND));
    expect(playChime).toHaveBeenCalledTimes(1);

    // 수락 창이 끝나고 다음 게임이 잡히면 다시
    act(() => emitReadyCheck({ state: "None", playerResponse: "None" }));
    act(() => emitReadyCheck(FOUND));
    expect(playChime).toHaveBeenCalledTimes(2);
  });

  it("게임 잡힘 알림이 꺼져 있으면 재생하지 않는다", async () => {
    vi.mocked(settingsApi.get).mockResolvedValue({
      ...DEFAULT_SETTINGS,
      matchFoundNotify: { enabled: false },
    });
    renderApp();
    const quick = screen.queryByRole("region", { name: "빠른 설정" });
    expect(quick).toBeNull();
    await waitFor(() => expect(onReadyCheck).toHaveBeenCalled());
    // 설정을 받은 뒤
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
    const toggle = await screen.findByRole("switch", { name: "게임 잡힘 알림" });
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "false"));
    expect(screen.getByRole("radio", { name: "차임" })).toBeDisabled();
    act(() => emitReadyCheck(FOUND));
    expect(playChime).not.toHaveBeenCalled();
  });

  it("앱 첫 클릭 때 오디오를 깨워 둔다", async () => {
    await ready();
    fireEvent.pointerDown(document.body);
    expect(primeAudio).toHaveBeenCalled();
  });

  it("설정 화면: 설명 문구와 들어 보기", async () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
    const features = screen.getByRole("region", { name: "기능" });
    expect(features).toHaveTextContent("데스크톱 알림과 효과음으로 알려요");
    const listen = within(features).getByRole("button", { name: "들어 보기" });
    await waitFor(() => expect(listen).toBeEnabled());
    fireEvent.click(listen);
    expect(playChime).toHaveBeenCalledTimes(1);
    expect(playChime).toHaveBeenLastCalledWith("chime");
  });

  it("효과음은 고를 때 조용하고, 들어 보기와 다음 게임에서 그 소리가 난다", async () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
    const bell = within(screen.getByRole("radiogroup", { name: "효과음" })).getByRole("radio", {
      name: "종",
    });
    await waitFor(() => expect(bell).toBeEnabled());
    fireEvent.click(bell);
    await waitFor(() =>
      expect(settingsApi.update).toHaveBeenCalledWith({ matchFoundSound: "bell" }),
    );
    await waitFor(() => expect(bell).toHaveAttribute("aria-checked", "true"));
    expect(playChime).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "들어 보기" }));
    expect(playChime).toHaveBeenLastCalledWith("bell");
    // 앞 테스트에서 남은 수락 창 표시를 지우고 시작
    act(() => emitReadyCheck({ state: "None", playerResponse: "None" }));
    act(() => emitReadyCheck(FOUND));
    expect(playChime).toHaveBeenCalledTimes(2);
    expect(playChime).toHaveBeenLastCalledWith("bell");
  });
});

describe("롤 패치 버전", () => {
  function aboutRegion() {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "설정" }));
    return screen.getByRole("region", { name: "정보" });
  }

  it("앱 버전 줄 아래 롤 패치 버전 줄 (클라이언트 버전), 그 아래 업데이트 내역", async () => {
    const about = aboutRegion();
    expect(await within(about).findByText("16.24")).toBeInTheDocument();
    const rows = within(about)
      .getAllByText(/^(앱 버전|롤 패치 버전|업데이트 내역|법적 고지)$/)
      .map((el) => el.textContent);
    expect(rows).toEqual(["앱 버전", "롤 패치 버전", "업데이트 내역", "법적 고지"]);
    // 두 버전 줄 모두 숫자가 오른쪽 끝(마지막 요소), 앞에 부가 정보
    for (const end of within(about).getAllByTestId("version-line-end")) {
      expect(end.lastElementChild).toHaveAttribute("data-testid", "version-value");
    }
    const values = within(about)
      .getAllByTestId("version-value")
      .map((el) => el.textContent);
    expect(values).toEqual(["0.1.0", "16.24"]);
    expect(within(about).queryByText("최신")).not.toBeInTheDocument();
  });

  it("연결 전엔 Data Dragon 최신 + 흐린 '최신'", async () => {
    vi.mocked(gameVersion).mockResolvedValue({ version: "16.25", latest: true });
    const about = aboutRegion();
    expect(await within(about).findByText("16.25")).toBeInTheDocument();
    expect(within(about).getByText("최신")).toBeInTheDocument();
    // "최신" 이 숫자 앞
    const patchEnd = within(about).getAllByTestId("version-line-end")[1] as HTMLElement;
    expect(Array.from(patchEnd.children).map((el) => el.textContent)).toEqual(["최신", "16.25"]);
  });

  it("둘 다 안 되면 -", async () => {
    vi.mocked(gameVersion).mockResolvedValue(null);
    const about = aboutRegion();
    const row = within(about).getByText("롤 패치 버전").parentElement as HTMLElement;
    expect(within(row).getByTestId("version-line-end").lastElementChild).toHaveAttribute(
      "data-testid",
      "version-value",
    );
    await waitFor(() => expect(gameVersion).toHaveBeenCalled());
    await waitFor(() => expect(row).toHaveTextContent("롤 패치 버전-"));
  });
});
