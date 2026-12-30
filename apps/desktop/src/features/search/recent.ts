/** 최근 검색 (이 PC 의 이 앱에만, 편의 기능이라 저장이 막혀도 동작한다) */
const KEY = "lol-air:recent-searches";
const MAX = 5;

export function loadRecent(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string").slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

export function saveRecent(list: string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // 저장이 막힌 환경(사생활 보호 모드 등)에서는 이번 실행에만 남는다
  }
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** 새 검색을 맨 앞에, 같은 이름(대소문자 무시)은 하나만, 5개까지 */
export function addRecent(list: string[], riotId: string): string[] {
  return [riotId, ...list.filter((item) => !same(item, riotId))].slice(0, MAX);
}

export function removeRecent(list: string[], riotId: string): string[] {
  return list.filter((item) => item !== riotId);
}
