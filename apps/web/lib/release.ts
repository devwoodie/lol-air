import { z } from "zod";

/** 공개 릴리스를 못 받았을 때 버튼이 가는 곳 */
export const RELEASES_PAGE = "https://github.com/devwoodie/lol-air/releases/latest";
export const REPO_PAGE = "https://github.com/devwoodie/lol-air";

export type Os = "mac" | "windows" | "other";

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
  os: "mac" | "windows";
  label: string;
  href: string;
  /** 설치 파일이 아니라 릴리스 페이지로 가면 새 탭 */
  external: boolean;
  /** 방문자 OS 버튼이면 강조 */
  primary: boolean;
}

const LABEL = { mac: "Mac 용 내려받기", windows: "Windows 용 내려받기" } as const;

/** 방문자 OS 버튼을 앞에·강조. 모르는 OS 는 Mac 먼저, 강조 없음. 설치 파일이 없으면 릴리스 페이지로 */
export function downloadButtons(release: LatestRelease | null, os: Os): DownloadButton[] {
  const order: ("mac" | "windows")[] = os === "windows" ? ["windows", "mac"] : ["mac", "windows"];
  return order.map((target) => {
    const href = release?.[target] ?? null;
    return {
      os: target,
      label: LABEL[target],
      href: href ?? RELEASES_PAGE,
      external: href === null,
      primary: target === os,
    };
  });
}

/** userAgent(+ userAgentData.platform) → OS. 아이폰·아이패드·안드로이드는 other */
export function detectOs(userAgent: string, platform = ""): Os {
  const text = `${platform} ${userAgent}`;
  if (/iPhone|iPad|iPod|Android/i.test(text)) return "other";
  if (/Mac/i.test(text)) return "mac";
  if (/Win/i.test(text)) return "windows";
  return "other";
}

/** 휴대폰·태블릿인지 (데스크톱 앱이라 여기서는 설치할 수 없다는 안내용). userAgentData.mobile 이 있으면 그것 */
export function isMobileDevice(userAgent: string, mobileHint = false): boolean {
  return mobileHint || /iPhone|iPad|iPod|Android|Mobile/i.test(userAgent);
}
