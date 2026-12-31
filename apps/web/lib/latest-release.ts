import { cacheLife } from "next/cache";
import { parseLatestRelease, type LatestRelease } from "./release";

const GITHUB_LATEST = "https://api.github.com/repos/devwoodie/lol-air/releases/latest";

/**
 * 공개된 최신 릴리스(버전·설치 파일 주소). 인증 없이 부르므로(GitHub 60회/시간) 한 시간 캐시한다.
 * 실패하거나 공개 릴리스가 없으면 null → 버튼은 릴리스 페이지로, 버전은 숨김.
 */
export async function getLatestRelease(): Promise<LatestRelease | null> {
  "use cache";
  cacheLife("hours");
  try {
    const response = await fetch(GITHUB_LATEST, {
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    return parseLatestRelease(await response.json());
  } catch {
    return null;
  }
}
