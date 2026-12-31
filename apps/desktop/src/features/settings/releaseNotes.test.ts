import fixtures from "./fixtures/releases.json";
import { formatReleaseDate, parseReleaseNotes, toReleaseEntries } from "./releaseNotes";

const body = (tag: string) => fixtures.find((r) => r.tag_name === tag)?.body ?? "";

describe("업데이트 노트 파싱 (release-please 마크다운 → 구역·항목 글자)", () => {
  it("1.0.1: 고친 것 한 줄, 커밋 해시 링크·compare 링크·제목 줄 없음", () => {
    expect(parseReleaseNotes(body("v1.0.1"))).toEqual([
      { title: "고친 것", items: ["업데이트 확인 결과가 화면에 안 보이던 문제"] },
    ]);
  });

  it("1.0.0: 새 기능 항목들, 순서 그대로, 해시 없음", () => {
    const [section, ...rest] = parseReleaseNotes(body("v1.0.0"));
    expect(rest).toEqual([]);
    expect(section?.title).toBe("새 기능");
    expect(section?.items[0]).toBe("Riot 추천 룬 3개, 챔피언 확정 때 자동 적용, 점멸 위치 고정");
    expect(section?.items.length).toBeGreaterThan(5);
    for (const item of section?.items ?? []) {
      expect(item).not.toMatch(/\[|\]|https?:|\b[0-9a-f]{7}\b/);
    }
  });

  it("여러 구역, 모르는 구역은 버림, 비어 있으면 빈 목록", () => {
    const text = [
      "## [1.1.0](https://x/compare/a...b) (2027-01-02)",
      "",
      "### 새 기능",
      "",
      "* 첫째 ([abc1234](https://x/commit/abc))",
      "* 둘째",
      "",
      "### 빨라진 것",
      "* 셋째 ([#12](https://x/issues/12)) ([def5678](https://x/commit/def))",
      "",
      "### Miscellaneous",
      "* 숨길 것",
    ].join("\r\n");
    expect(parseReleaseNotes(text)).toEqual([
      { title: "새 기능", items: ["첫째", "둘째"] },
      { title: "빨라진 것", items: ["셋째"] },
    ]);
    expect(parseReleaseNotes("")).toEqual([]);
  });

  it("항목 글자의 마크다운 링크는 글자만 남긴다(HTML 로 넣지 않음)", () => {
    expect(parseReleaseNotes("### 고친 것\n* [설정](https://x) 화면 <b>문구</b>")).toEqual([
      { title: "고친 것", items: ["설정 화면 <b>문구</b>"] },
    ]);
  });
});

describe("업데이트 내역 목록", () => {
  it("공개 릴리스만, 버전은 v 없이, 지금 버전 표시, 날짜는 한국 시간 '12월 31일'", () => {
    const raw = [
      ...fixtures,
      { ...fixtures[0], tag_name: "v1.0.2", name: "LOL.AIR 1.0.2", draft: true },
      { ...fixtures[0], tag_name: "v1.1.0-beta.1", prerelease: true },
    ];
    const entries = toReleaseEntries(raw, "1.0.1");
    expect(entries.map((e) => [e.version, e.current])).toEqual([
      ["1.0.1", true],
      ["1.0.0", false],
    ]);
    expect(entries[0]?.date).toBe("12월 31일");
    expect(entries[0]?.sections[0]?.title).toBe("고친 것");
  });

  it("날짜: UTC 늦은 밤은 한국 날짜로", () => {
    expect(formatReleaseDate("2026-12-31T16:00:00Z")).toBe("1월 1일");
    expect(formatReleaseDate("bad")).toBe("");
  });
});
