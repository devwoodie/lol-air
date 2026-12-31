import { cacheLife } from "next/cache";
import { parseLatestRelease, type LatestRelease } from "./release";

const GITHUB_LATEST = "https://api.github.com/repos/devwoodie/lol-air/releases/latest";

/**
 * 공개된 최신 릴리스(버전·설치 파일 주소). 새 릴리스를 공개하면 최대 5분 뒤 반영된다.
 * 모든 방문자가 같은 캐시를 써서 GitHub 호출은 시간당 약 12번(인증 없는 제한 60번).
 * (Next 의 'minutes' 프로필은 1분마다 새로 받아 시간당 60번까지 될 수 있어 쓰지 않는다)
 * 실패하거나 공개 릴리스가 없으면 null → 버튼은 릴리스 페이지로, 버전은 숨김.
 */
export async function getLatestRelease(): Promise<LatestRelease | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 300, expire: 3600 });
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
