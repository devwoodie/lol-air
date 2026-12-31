import {
  ChevronDown,
  History,
  PanelTop,
  RefreshCw,
  Search,
  Sparkles,
  Swords,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { CopyCommand } from "./CopyCommand";

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-lg font-semibold text-air-text">
      {children}
    </h2>
  );
}

const FEATURES: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Zap,
    title: "자동 수락",
    body: "게임이 잡히면 3초 뒤 알아서 수락해요. 알림과 효과음도 함께.",
  },
  {
    icon: Sparkles,
    title: "추천 룬 자동 적용",
    body: "Riot 추천 룬 3개 중 하나를 챔피언 확정 때 바로 적용해요.",
  },
  {
    icon: Swords,
    title: "선택 챔피언",
    body: "고른 챔피언의 룬·게임 속 추천 아이템·스킬을 한 화면에서.",
  },
  { icon: History, title: "내 전적", body: "최근 20판과 10명 상세 기록을 롤 클라이언트에서 바로." },
  {
    icon: PanelTop,
    title: "메뉴 막대에 조용히 상주",
    body: "창을 닫아도 뒤에서 동작하고, 로그인할 때 자동으로 켤 수 있어요.",
  },
  {
    icon: RefreshCw,
    title: "자동 업데이트",
    body: "새 버전을 알아서 받아 두고, 누르면 바로 바뀌어요.",
  },
];

export function Features() {
  return (
    <section aria-labelledby="features" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <SectionTitle id="features">할 수 있는 것</SectionTitle>
        <span className="inline-flex items-center gap-1 rounded-full bg-air-surface px-2 py-0.5 text-[11px] text-air-muted">
          <Search className="size-3" aria-hidden />
          곧: 소환사 검색 (Riot 정식 키 승인 후)
        </span>
      </div>
      <ul data-testid="features" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, body }) => (
          <li
            key={title}
            className="flex h-full min-w-0 flex-col gap-2 rounded-xl bg-air-surface p-4"
          >
            <Icon className="size-4 text-air-accent" aria-hidden />
            <h3 className="text-sm font-semibold">{title}</h3>
            <p className="text-[13px] leading-relaxed text-air-muted">{body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Steps({ children }: { children: ReactNode }) {
  return (
    <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[13px] leading-relaxed text-air-muted marker:text-air-faint">
      {children}
    </ol>
  );
}

const QUARANTINE_COMMAND = "xattr -dr com.apple.quarantine /Applications/LOL.AIR.app";

export function Install() {
  return (
    <section aria-labelledby="install" className="flex min-w-0 flex-col gap-4">
      <SectionTitle id="install">설치</SectionTitle>
      <div data-testid="install" className="grid min-w-0 gap-3 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3 rounded-xl bg-air-surface p-4">
          <h3 className="text-sm font-semibold">Mac</h3>
          <Steps>
            <li>내려받은 dmg를 열고 LOL.AIR를 응용 프로그램 폴더로 끌어 넣어요.</li>
            <li>처음 열 때 경고가 뜨면 닫아요.</li>
            <li>
              시스템 설정 → 개인정보 보호 및 보안 → 아래쪽의{" "}
              <b className="text-air-text">그래도 열기</b>
            </li>
          </Steps>
          <p className="text-[12px] text-air-faint">또는 터미널에서 한 줄로:</p>
          <CopyCommand command={QUARANTINE_COMMAND} />
        </div>
        <div className="flex min-w-0 flex-col gap-3 rounded-xl bg-air-surface p-4">
          <h3 className="text-sm font-semibold">Windows</h3>
          <Steps>
            <li>내려받은 setup.exe를 실행해요.</li>
            <li>
              <b className="text-air-text">Windows의 PC 보호</b> 창이 뜨면{" "}
              <b className="text-air-text">추가 정보</b>를 눌러요.
            </li>
            <li>
              <b className="text-air-text">실행</b>을 누르면 설치가 시작돼요.
            </li>
          </Steps>
        </div>
      </div>
      <p className="text-[12px] leading-relaxed text-air-faint">
        왜 경고가 뜨나요? 개인이 만든 무료 앱이라 유료 코드 서명 인증서가 없어서예요. 코드는 모두
        공개 GitHub에 있어요.
      </p>
    </section>
  );
}

const FAQ: { q: string; a: ReactNode }[] = [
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
];

export function Faq() {
  return (
    <section aria-labelledby="faq" className="flex min-w-0 flex-col gap-4">
      <SectionTitle id="faq">자주 묻는 질문</SectionTitle>
      <div className="flex flex-col gap-2">
        {FAQ.map(({ q, a }) => (
          <details key={q} className="group rounded-xl bg-air-surface px-4 py-3">
            <summary className="flex list-none items-center justify-between gap-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-air-accent [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown
                className="size-4 shrink-0 text-air-faint transition-transform group-open:rotate-180 motion-reduce:transition-none"
                aria-hidden
              />
            </summary>
            <p className="mt-2 text-[13px] leading-relaxed text-air-muted">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
