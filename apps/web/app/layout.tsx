import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

const DESCRIPTION =
  "가볍게 켜 두는 롤 보조 프로그램. 자동 수락, 룬 자동 적용, 전적을 Mac·Windows에서.";

// 아이콘·OG 이미지는 app/ 의 파일 규칙(favicon.ico, icon.png, apple-icon.png,
// opengraph-image.tsx, twitter-image.tsx)이 자동으로 넣는다.
export const metadata: Metadata = {
  metadataBase: new URL("https://lol-air.devwoodie.com"),
  title: "LOL.AIR — 가볍게 켜 두는 롤 보조 프로그램",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "ko_KR",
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1c1c21",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
