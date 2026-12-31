import type { ReactNode } from "react";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "../globals.css";

/** 루트 레이아웃 공통 틀. 한국어(app/(ko))와 영어(app/(en))가 <html lang> 만 다르게 쓴다 */
export function RootDocument({ lang, children }: { lang: "ko" | "en"; children: ReactNode }) {
  return (
    <html lang={lang} className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
