import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { KO, type LandingContent } from "../../content/landing";
import { REPO_PAGE } from "../../lib/release";

/** 빌드 때 고정 (요청 시각을 읽지 않아 페이지가 정적으로 남는다) */
const COPYRIGHT_YEAR = 2026;

const LINK =
  "rounded-sm hover:text-air-text hover:underline focus-visible:outline-2 focus-visible:outline-air-accent";

/** 바닥글: 비보증 문구(한국어판은 한·영, 영어판은 영어 원문), 약관·개인정보 링크, ©·버전·GitHub */
export function SiteFooter({
  version,
  content = KO,
}: {
  version?: string | null;
  content?: LandingContent;
}) {
  const { footer } = content;
  return (
    <footer className="bg-air-side">
      <div className="page-gutter mx-auto flex w-full max-w-5xl flex-col gap-3 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] text-[12px] leading-relaxed text-air-faint">
        {footer.disclaimers.map(({ text, lang }) => (
          <p key={text} lang={lang} className="[overflow-wrap:anywhere]">
            {text}
          </p>
        ))}
        <nav
          aria-label={footer.legalLabel}
          className="flex flex-wrap items-center gap-x-2 text-air-muted"
        >
          <Link href={footer.terms.href} className={LINK}>
            {footer.terms.label}
          </Link>
          <span aria-hidden="true">·</span>
          <Link href={footer.privacy.href} className={LINK}>
            {footer.privacy.label}
          </Link>
        </nav>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-air-muted">
          <span>© {COPYRIGHT_YEAR} LOL.AIR</span>
          {version && <span>v{version}</span>}
          <a
            href={REPO_PAGE}
            target="_blank"
            rel="noreferrer"
            className={`inline-flex items-center gap-1 ${LINK}`}
          >
            GitHub
            <ExternalLink className="size-3" aria-hidden />
            <span className="sr-only">{content.newTab}</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
