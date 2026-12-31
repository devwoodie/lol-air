import { ExternalLink } from "lucide-react";
import { LANGUAGES, type LandingContent } from "../../content/landing";
import type { LatestRelease } from "../../lib/release";
import { REPO_PAGE } from "../../lib/release";
import { AppPreview } from "./AppPreview";
import { DownloadButtons } from "./DownloadButtons";
import { Faq, Features, Install } from "./Sections";
import { SiteFooter } from "./SiteFooter";
import { SiteLogo } from "./SiteLogo";

const HEADER_LINK =
  "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] text-air-muted hover:bg-air-surface hover:text-air-text focus-visible:outline-2 focus-visible:outline-air-accent";

/** 머리줄 오른쪽 언어 전환. 지금 언어는 글자만, 다른 언어는 링크(루트 레이아웃이 달라 전체 새로 불러옴) */
function LanguageSwitch({ content }: { content: LandingContent }) {
  return (
    <nav aria-label={content.languageLabel} className="flex items-center text-[13px]">
      {LANGUAGES.map(({ locale, label, href, lang }, index) => (
        <span key={locale} className="flex items-center">
          {index > 0 && (
            <span aria-hidden="true" className="text-air-faint">
              /
            </span>
          )}
          {locale === content.locale ? (
            <span aria-current="page" lang={lang} className="px-2 py-1 font-medium text-air-text">
              {label}
            </span>
          ) : (
            <a href={href} hrefLang={lang} lang={lang} className={HEADER_LINK}>
              {label}
            </a>
          )}
        </span>
      ))}
    </nav>
  );
}

/** 소개 페이지 본체. 한국어(/)와 영어(/en)가 같은 섹션에 문구 사전만 바꿔 넘긴다 */
export function Landing({
  content,
  release,
}: {
  content: LandingContent;
  release: LatestRelease | null;
}) {
  const [firstLine, secondLine] = content.hero.titleLines;
  return (
    <>
      <header className="page-gutter mx-auto flex w-full max-w-5xl items-center justify-between gap-3 py-4">
        <SiteLogo className="h-4 sm:h-5" />
        <div className="flex items-center gap-1">
          <LanguageSwitch content={content} />
          <a href={REPO_PAGE} target="_blank" rel="noreferrer" className={HEADER_LINK}>
            GitHub
            <ExternalLink className="size-3.5" aria-hidden />
            <span className="sr-only">{content.newTab}</span>
          </a>
        </div>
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
              {firstLine}
              <br />
              {secondLine}
            </h1>
            <p className="text-[15px] leading-relaxed text-air-muted">{content.hero.description}</p>
            <DownloadButtons release={release} content={content} />
            <p className="text-[12px] text-air-faint">
              {release && <>v{release.version} · </>}
              {content.hero.meta}
            </p>
          </div>
          <div className="min-w-0">
            <AppPreview label={content.previewLabel} />
          </div>
        </section>

        <Features content={content} />
        <Install content={content} />
        <Faq content={content} />
      </main>

      <SiteFooter version={release?.version ?? null} content={content} />
    </>
  );
}
