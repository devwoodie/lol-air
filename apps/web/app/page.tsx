import { DISCLAIMER_EN, DISCLAIMER_KO } from "@lol-air/shared";
import { ExternalLink } from "lucide-react";
import { getLatestRelease } from "../lib/latest-release";
import { REPO_PAGE } from "../lib/release";
import { AppPreview } from "./_components/AppPreview";
import { DownloadButtons } from "./_components/DownloadButtons";
import { Faq, Features, Install } from "./_components/Sections";
import { SiteLogo } from "./_components/SiteLogo";

/** 빌드 때 고정 (요청 시각을 읽지 않아 페이지가 정적으로 남는다) */
const COPYRIGHT_YEAR = 2026;

function GitHubLink({ className = "" }: { className?: string }) {
  return (
    <a
      href={REPO_PAGE}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] text-air-muted hover:bg-air-surface hover:text-air-text focus-visible:outline-2 focus-visible:outline-air-accent ${className}`}
    >
      GitHub
      <ExternalLink className="size-3.5" aria-hidden />
      <span className="sr-only">(새 탭)</span>
    </a>
  );
}

/** 소개 페이지: 무엇인지 알고 바로 내려받는 곳 (Riot 정식 키 신청의 제품 웹사이트) */
export default async function Home() {
  const release = await getLatestRelease();
  return (
    <>
      <header className="page-gutter mx-auto flex w-full max-w-5xl items-center justify-between gap-3 py-4">
        <SiteLogo className="h-4 sm:h-5" />
        <GitHubLink />
      </header>

      <main className="page-gutter mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col gap-10 pt-4 pb-12 sm:gap-14 sm:pt-10 lg:gap-16 lg:pt-14">
        <section
          aria-labelledby="hero"
          data-testid="hero"
          className="grid min-w-0 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10"
        >
          <div className="flex min-w-0 flex-col gap-5">
            <h1
              id="hero"
              className="text-[clamp(1.75rem,6.5vw,2.5rem)] leading-tight font-semibold tracking-tight"
            >
              가볍게 켜 두는
              <br />롤 보조 프로그램
            </h1>
            <p className="text-[15px] leading-relaxed text-air-muted">
              자동 수락, 추천 룬 자동 적용, 전적까지. 롤을 켜면 알아서 연결돼요.
            </p>
            <DownloadButtons release={release} />
            <p className="text-[12px] text-air-faint">
              {release && <>v{release.version} · </>}Mac(M칩·인텔) · Windows 10 이상 · 무료
            </p>
          </div>
          <div className="min-w-0">
            <AppPreview />
          </div>
        </section>

        <Features />
        <Install />
        <Faq />
      </main>

      <footer className="bg-air-side">
        <div className="page-gutter mx-auto flex w-full max-w-5xl flex-col gap-3 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] text-[12px] leading-relaxed text-air-faint">
          <p>{DISCLAIMER_KO}</p>
          <p lang="en" className="[overflow-wrap:anywhere]">
            {DISCLAIMER_EN}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-air-muted">
            <span>© {COPYRIGHT_YEAR} LOL.AIR</span>
            {release && <span>v{release.version}</span>}
            <GitHubLink className="-ml-2" />
          </div>
        </div>
      </footer>
    </>
  );
}
