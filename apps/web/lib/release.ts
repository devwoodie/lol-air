import { z } from "zod";

/** 공개 릴리스를 못 받았을 때 버튼이 가는 곳 */
export const RELEASES_PAGE = "https://github.com/devwoodie/lol-air/releases/latest";
export const REPO_PAGE = "https://github.com/devwoodie/lol-air";

export interface LatestRelease {
  /** "1.0.1" (v 없이) */
  version: string;
  /** .dmg 주소 */
  mac: string | null;
  /** -setup.exe 주소 */
  windows: string | null;
}

const GitHubReleaseSchema = z.object({
  tag_name: z.string(),
  draft: z.boolean().optional(),
  assets: z.array(z.object({ name: z.string(), browser_download_url: z.string().url() })).catch([]),
});

/** GitHub /releases/latest 응답 → 버전·설치 파일 주소. 모양이 다르거나 드래프트면 null */
export function parseLatestRelease(raw: unknown): LatestRelease | null {
  const parsed = GitHubReleaseSchema.safeParse(raw);
  if (!parsed.success || parsed.data.draft) return null;
  const find = (test: (name: string) => boolean) =>
    parsed.data.assets.find((asset) => test(asset.name.toLowerCase()))?.browser_download_url ??
    null;
  return {
    version: parsed.data.tag_name.replace(/^v/, ""),
    mac: find((name) => name.endsWith(".dmg")),
    windows: find((name) => name.endsWith("-setup.exe")),
  };
}

export interface DownloadButton {
  os: "windows" | "mac";
  href: string;
  /** 설치 파일이 아니라 릴리스 페이지로 가면 새 탭 */
  external: boolean;
  /** 주 버튼(글래시어). 롤은 대부분 Windows 에서 하므로 Windows 만 */
  primary: boolean;
}

/** 다운로드 버튼: 항상 Windows 앞·강조, Mac 뒤·보조. 설치 파일이 없으면 릴리스 페이지로. 글자는 content/landing.ts */
export function downloadButtons(release: LatestRelease | null): DownloadButton[] {
  return (["windows", "mac"] as const).map((target) => {
    const href = release?.[target] ?? null;
    return {
      os: target,
      href: href ?? RELEASES_PAGE,
      external: href === null,
      primary: target === "windows",
    };
  });
}

/** 휴대폰·태블릿인지 (데스크톱 앱이라 여기서는 설치할 수 없다는 안내용). userAgentData.mobile 이 있으면 그것 */
export function isMobileDevice(userAgent: string, mobileHint = false): boolean {
  return mobileHint || /iPhone|iPad|iPod|Android|Mobile/i.test(userAgent);
}
