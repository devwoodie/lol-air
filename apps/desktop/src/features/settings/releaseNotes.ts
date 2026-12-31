import { z } from "zod";

/** 화면에 보여 줄 구역 (release-please 설정의 보이는 구역) */
const SECTIONS = ["새 기능", "고친 것", "빨라진 것"] as const;

export interface NoteSection {
  title: string;
  items: string[];
}

export interface ReleaseEntry {
  /** "1.0.1" (v 없이) */
  version: string;
  /** "12월 31일" */
  date: string;
  current: boolean;
  sections: NoteSection[];
}

/** 항목 글자만: 커밋 해시·이슈 링크 꼬리 "([abc1234](…))" 를 지우고, 남은 [글자](주소)·**굵게** 는 글자만 */
function cleanItem(text: string): string {
  return text
    .replace(/\s*\(\[[^\]]*\]\([^)]*\)\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * release-please 노트 마크다운 → 구역 제목(새 기능·고친 것·빨라진 것)과 항목 글자.
 * 버전 제목 줄(## [1.0.1](compare…) (날짜))·빈 줄·모르는 구역은 버린다. 결과는 텍스트로만 그린다.
 */
export function parseReleaseNotes(body: string): NoteSection[] {
  const sections: NoteSection[] = [];
  let current: NoteSection | null = null;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^#{3,}\s+(.+)$/.exec(line);
    if (heading) {
      const title = heading[1]?.trim() ?? "";
      current = (SECTIONS as readonly string[]).includes(title) ? { title, items: [] } : null;
      if (current) sections.push(current);
      continue;
    }
    if (/^#{1,2}\s/.test(line)) {
      current = null;
      continue;
    }
    const item = /^[*-]\s+(.+)$/.exec(line);
    const text = item?.[1] ? cleanItem(item[1]) : "";
    if (current && text) current.items.push(text);
  }
  return sections.filter((section) => section.items.length > 0);
}

const DATE_FORMAT = new Intl.DateTimeFormat("ko-KR", {
  month: "long",
  day: "numeric",
  timeZone: "Asia/Seoul",
});

/** "2026-12-31T02:45:51Z" → "12월 31일" (한국 시간) */
export function formatReleaseDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : DATE_FORMAT.format(date);
}

const ReleaseSchema = z.object({
  tag_name: z.string(),
  draft: z.boolean().catch(false),
  prerelease: z.boolean().catch(false),
  published_at: z.string().nullable().catch(null),
  body: z.string().nullable().catch(null),
});

/** GitHub 릴리스 목록 → 화면 항목. 공개된 정식 릴리스만, 지금 앱 버전 표시 */
export function toReleaseEntries(raw: unknown, currentVersion: string | null): ReleaseEntry[] {
  const list = z.array(z.unknown()).catch([]).parse(raw);
  return list.flatMap((item) => {
    const release = ReleaseSchema.safeParse(item);
    if (!release.success || release.data.draft || release.data.prerelease) return [];
    const version = release.data.tag_name.replace(/^v/, "");
    return [
      {
        version,
        date: release.data.published_at ? formatReleaseDate(release.data.published_at) : "",
        current: version === currentVersion,
        sections: parseReleaseNotes(release.data.body ?? ""),
      },
    ];
  });
}
