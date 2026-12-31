import Link from "next/link";
import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteLogo } from "./SiteLogo";

interface LegalPageProps {
  titleKo: string;
  titleEn: string;
  effectiveKo: string;
  effectiveEn: string;
  ko: ReactNode;
  en: ReactNode;
}

/** 이용약관·개인정보처리방침 틀: 한국어 먼저, 영어(심사용) 아래. 읽기 좋은 폭(약 65자) */
export function LegalPage({ titleKo, titleEn, effectiveKo, effectiveEn, ko, en }: LegalPageProps) {
  return (
    <>
      <header className="page-gutter mx-auto flex w-full max-w-5xl items-center justify-between gap-3 py-4">
        <Link
          href="/"
          aria-label="LOL.AIR 소개 페이지로"
          className="rounded-sm focus-visible:outline-2 focus-visible:outline-air-accent"
        >
          <SiteLogo className="h-4 sm:h-5" />
        </Link>
        <nav aria-label="언어" className="flex gap-1 text-[13px]">
          <a
            href="#ko"
            className="rounded-md px-2 py-1 text-air-muted hover:bg-air-surface hover:text-air-text"
          >
            한국어
          </a>
          <a
            href="#en"
            lang="en"
            className="rounded-md px-2 py-1 text-air-muted hover:bg-air-surface hover:text-air-text"
          >
            English
          </a>
        </nav>
      </header>
      <main className="page-gutter mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col pt-4 pb-14 sm:pt-8">
        <article className="mx-auto flex w-full max-w-[65ch] min-w-0 flex-col gap-16">
          <section id="ko" aria-labelledby="ko-title" className="flex flex-col gap-4">
            <h1 id="ko-title" className="text-2xl font-semibold tracking-tight">
              {titleKo}
            </h1>
            <p className="text-[13px] text-air-faint">시행일: {effectiveKo}</p>
            {ko}
          </section>
          <section
            id="en"
            lang="en"
            aria-labelledby="en-title"
            className="flex flex-col gap-4 pt-4"
          >
            <h2 id="en-title" className="text-2xl font-semibold tracking-tight">
              {titleEn}
            </h2>
            <p className="text-[13px] text-air-faint">Effective date: {effectiveEn}</p>
            {en}
          </section>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

/** 본문 조각: 소제목 + 문단/목록 */
export function Clause({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-[15px] font-semibold text-air-text">{title}</h3>
      <div className="flex flex-col gap-2 text-[14px] leading-relaxed text-air-muted">
        {children}
      </div>
    </div>
  );
}

export function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-air-faint">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

export function Mail({ email }: { email: string }) {
  return (
    <a
      href={`mailto:${email}`}
      className="text-air-accent underline-offset-2 hover:underline [overflow-wrap:anywhere]"
    >
      {email}
    </a>
  );
}
