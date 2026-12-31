import type { Viewport } from "next";

export const SITE_URL = "https://lol-air.devwoodie.com";

/** 언어별 주소 (hreflang). x-default 는 한국어 */
export const LANGUAGE_ALTERNATES = { ko: "/", en: "/en", "x-default": "/" } as const;

export const VIEWPORT: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1c1c21",
};
