import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SITE_URL, VIEWPORT } from "../../lib/site";
import { RootDocument } from "../_components/RootDocument";

const DESCRIPTION =
  "가볍게 켜 두는 롤 보조 프로그램. 자동 수락, 룬 자동 적용, 전적을 Mac·Windows에서.";

// 루트 레이아웃이 언어별로 둘이다: 한국어 app/(ko) — /, /terms, /privacy, 영어 app/(en) — /en.
// 아이콘·OG 이미지는 app/ 의 파일 규칙(favicon.ico, icon.png, apple-icon.png,
// opengraph-image.tsx, twitter-image.tsx)이 자동으로 넣는다.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "LOL.AIR — 가볍게 켜 두는 롤 보조 프로그램",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "ko_KR",
    alternateLocale: ["en_US"],
    siteName: "LOL.AIR",
    url: "/",
    title: "LOL.AIR",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "LOL.AIR",
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = VIEWPORT;

export default function KoreanRootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <RootDocument lang="ko">{children}</RootDocument>;
}
