import { DISCLAIMER_EN, DISCLAIMER_KO } from "@lol-air/shared";

/**
 * 소개 페이지 문구 사전. 한국어는 `/`, 영어는 `/en`. 섹션 컴포넌트는 같고 이 사전만 바꿔 넘긴다.
 * 굵게 쓸 부분은 { strong: "…" } 조각으로 적는다(HTML 문자열을 넣지 않는다).
 */
export type Locale = "ko" | "en";

/** 문장 조각: 그냥 글자 또는 굵은 글자 */
export type Segment = string | { strong: string };

export type FeatureKey = "autoAccept" | "runes" | "champion" | "matches" | "tray" | "update";

export interface LandingContent {
  locale: Locale;
  /** 머리줄 언어 전환 묶음의 이름 */
  languageLabel: string;
  newTab: string;
  hero: { titleLines: [string, string]; description: string; meta: string };
  download: { mac: string; windows: string; mobileHint: string };
  previewLabel: string;
  features: {
    title: string;
    comingSoon: string;
    items: { key: FeatureKey; title: string; body: string }[];
  };
  install: {
    title: string;
    mac: Segment[][];
    terminal: string;
    windows: Segment[][];
    why: string;
  };
  copy: { copy: string; copied: string };
  faq: { title: string; items: { q: string; a: string }[] };
  footer: {
    disclaimers: { text: string; lang?: string }[];
    legalLabel: string;
    terms: { label: string; href: string };
    privacy: { label: string; href: string };
  };
}

export const KO: LandingContent = {
  locale: "ko",
  languageLabel: "언어",
  newTab: "(새 탭)",
  hero: {
    titleLines: ["가볍게 켜 두는", "롤 보조 프로그램"],
    description: "자동 수락, 추천 룬 자동 적용, 전적까지. 롤을 켜면 알아서 연결돼요.",
    meta: "Windows 10 이상 · Mac(M칩·인텔) · 무료",
  },
  download: {
    mac: "Mac 용 내려받기",
    windows: "Windows 용 내려받기",
    mobileHint: "데스크톱 앱이에요. PC에서 내려받아 주세요.",
  },
  previewLabel: "LOL.AIR 홈 화면 미리보기: 내 정보, 빠른 설정, 최근 전적",
  features: {
    title: "할 수 있는 것",
    comingSoon: "곧: 소환사 검색 (Riot 정식 키 승인 후)",
    items: [
      {
        key: "autoAccept",
        title: "자동 수락",
        body: "게임이 잡히면 3초 뒤 알아서 수락해요. 알림과 효과음도 함께.",
      },
      {
        key: "runes",
        title: "추천 룬 자동 적용",
        body: "Riot 추천 룬 3개 중 하나를 챔피언 확정 때 바로 적용해요.",
      },
      {
        key: "champion",
        title: "선택 챔피언",
        body: "고른 챔피언의 룬·게임 속 추천 아이템·스킬을 한 화면에서.",
      },
      {
        key: "matches",
        title: "내 전적",
        body: "최근 20판과 10명 상세 기록을 롤 클라이언트에서 바로.",
      },
      {
        key: "tray",
        title: "메뉴 막대에 조용히 상주",
        body: "창을 닫아도 뒤에서 동작하고, 로그인할 때 자동으로 켤 수 있어요.",
      },
      {
        key: "update",
        title: "자동 업데이트",
        body: "새 버전을 알아서 받아 두고, 누르면 바로 바뀌어요.",
      },
    ],
  },
  install: {
    title: "설치",
    mac: [
      ["내려받은 dmg를 열고 LOL.AIR를 응용 프로그램 폴더로 끌어 넣어요."],
      ["처음 열 때 경고가 뜨면 닫아요."],
      ["시스템 설정 → 개인정보 보호 및 보안 → 아래쪽의 ", { strong: "그래도 열기" }],
    ],
    terminal: "또는 터미널에서 한 줄로:",
    windows: [
      ["내려받은 setup.exe를 실행해요."],
      [{ strong: "Windows의 PC 보호" }, " 창이 뜨면 ", { strong: "추가 정보" }, "를 눌러요."],
      [{ strong: "실행" }, "을 누르면 설치가 시작돼요."],
    ],
    why: "왜 경고가 뜨나요? 개인이 만든 무료 앱이라 유료 코드 서명 인증서가 없어서예요. 코드는 모두 공개 GitHub에 있어요.",
  },
  copy: { copy: "명령 복사", copied: "복사했어요" },
  faq: {
    title: "자주 묻는 질문",
    items: [
      { q: "무료인가요?", a: "네, 무료예요. 광고나 결제도 없어요." },
      {
        q: "계정이 정지되지 않나요?",
        a: "Riot이 공개한 롤 클라이언트 API와 Live Client Data만 써요. 게임 메모리를 읽지 않고, 게임 안에서 이득을 주는 기능도 없어요. Vanguard와도 충돌하지 않아요.",
      },
      {
        q: "개인정보는요?",
        a: "Riot 계정 로그인 정보를 받지 않아요. 설정과 기록은 내 PC에만 저장돼요.",
      },
      { q: "Mac·Windows 둘 다 되나요?", a: "네. Mac(M칩·인텔)과 Windows 10 이상에서 동작해요." },
      {
        q: "업데이트는 어떻게 하나요?",
        a: "앱이 새 버전을 알아서 받아 두고 알려 줘요. 누르면 다시 시작하면서 바뀌어요.",
      },
    ],
  },
  footer: {
    disclaimers: [{ text: DISCLAIMER_KO }, { text: DISCLAIMER_EN, lang: "en" }],
    legalLabel: "약관",
    terms: { label: "이용약관", href: "/terms" },
    privacy: { label: "개인정보처리방침", href: "/privacy" },
  },
};

export const EN: LandingContent = {
  locale: "en",
  languageLabel: "Language",
  newTab: "(opens in a new tab)",
  hero: {
    titleLines: ["A lightweight", "League of Legends companion"],
    description:
      "Auto-accept, recommended runes applied for you, and your match history. It connects as soon as League starts.",
    meta: "Windows 10 or later · Mac (Apple silicon & Intel) · Free",
  },
  download: {
    mac: "Download for Mac",
    windows: "Download for Windows",
    mobileHint: "LOL.AIR is a desktop app. Please download it on your computer.",
  },
  previewLabel: "LOL.AIR home screen preview: profile, quick settings, recent matches",
  features: {
    title: "What it does",
    comingSoon: "Coming soon: Summoner Search (after Riot production key approval)",
    items: [
      {
        key: "autoAccept",
        title: "Auto-accept",
        body: "Accepts the match 3 seconds after it pops, with a notification and sound.",
      },
      {
        key: "runes",
        title: "Recommended runes",
        body: "Applies one of Riot's three recommended rune pages when you lock in.",
      },
      {
        key: "champion",
        title: "Champion select",
        body: "Runes, Riot's in-game recommended items and skills for your champion on one screen.",
      },
      {
        key: "matches",
        title: "Match history",
        body: "Your last 20 games and full 10-player details, straight from the League client.",
      },
      {
        key: "tray",
        title: "Quietly in the menu bar",
        body: "Keeps running after you close the window, and can start when you log in.",
      },
      {
        key: "update",
        title: "Auto-update",
        body: "Downloads new versions in the background and updates with one click.",
      },
    ],
  },
  install: {
    title: "Install",
    mac: [
      ["Open the downloaded .dmg and drag LOL.AIR into Applications."],
      ["If a warning appears the first time you open it, close it."],
      [
        "Go to System Settings → Privacy & Security and click ",
        { strong: "Open Anyway" },
        " at the bottom.",
      ],
    ],
    terminal: "Or run this in Terminal:",
    windows: [
      ["Run the downloaded setup.exe."],
      [
        "When ",
        { strong: "Windows protected your PC" },
        " appears, click ",
        { strong: "More info" },
        ".",
      ],
      ["Click ", { strong: "Run anyway" }, " to start the installation."],
    ],
    why: "Why the warning? LOL.AIR is a free app made by an individual developer, so it isn't signed with a paid code-signing certificate. All of the code is public on GitHub.",
  },
  copy: { copy: "Copy command", copied: "Copied" },
  faq: {
    title: "FAQ",
    items: [
      { q: "Is it free?", a: "Yes. No ads, no payments." },
      {
        q: "Can my account get banned?",
        a: "LOL.AIR only uses the League client API and Live Client Data that Riot makes available. It never reads game memory and has no features that give an in-game advantage. It doesn't conflict with Vanguard.",
      },
      {
        q: "What about my privacy?",
        a: "LOL.AIR never asks for your Riot login. Your settings and history stay on your PC.",
      },
      {
        q: "Does it work on both Mac and Windows?",
        a: "Yes. Mac (Apple silicon & Intel) and Windows 10 or later.",
      },
      {
        q: "How do updates work?",
        a: "The app downloads new versions in the background and lets you know. Click to restart and update.",
      },
    ],
  },
  footer: {
    disclaimers: [{ text: DISCLAIMER_EN }],
    legalLabel: "Legal",
    terms: { label: "Terms of Service", href: "/terms#en" },
    privacy: { label: "Privacy Policy", href: "/privacy#en" },
  },
};

export const LANDING: Record<Locale, LandingContent> = { ko: KO, en: EN };

/** 언어 전환 링크 (머리줄 오른쪽). 영어 이름 대신 짧게 EN */
export const LANGUAGES: { locale: Locale; label: string; href: string; lang: string }[] = [
  { locale: "ko", label: "한국어", href: "/", lang: "ko" },
  { locale: "en", label: "EN", href: "/en", lang: "en" },
];
