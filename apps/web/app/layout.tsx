import type { Metadata } from "next";
import type { ReactNode } from "react";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

const DESCRIPTION = "리그 오브 레전드만을 위한 가볍고 예쁜 데스크톱 보조 프로그램";

// 아이콘·OG 이미지는 app/ 의 파일 규칙(favicon.ico, icon.png, apple-icon.png,
// opengraph-image.tsx, twitter-image.tsx)이 자동으로 넣는다.
export const metadata: Metadata = {
  metadataBase: new URL("https://lol-air.devwoodie.com"),
  title: "LOL.AIR",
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

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
