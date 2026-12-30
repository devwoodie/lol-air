export type Platform = "macos" | "windows" | "linux";

/** 웹뷰 userAgent 로 OS 를 판별한다. Tauri 웹뷰는 Mac=WKWebView, Windows=WebView2. */
export function detectPlatform(userAgent: string = navigator.userAgent): Platform {
  if (/Mac/i.test(userAgent)) return "macos";
  if (/Windows/i.test(userAgent)) return "windows";
  return "linux";
}
