import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SITE_URL, VIEWPORT } from "../../lib/site";
import { RootDocument } from "../_components/RootDocument";

const DESCRIPTION =
  "A lightweight League of Legends companion for Mac and Windows: auto-accept, recommended runes and match history.";

/** 영어판 루트 레이아웃 (/en). <html lang="en"> */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "LOL.AIR — A lightweight League of Legends companion",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "en_US",
    alternateLocale: ["ko_KR"],
    siteName: "LOL.AIR",
    url: "/en",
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

export default function EnglishRootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <RootDocument lang="en">{children}</RootDocument>;
}
