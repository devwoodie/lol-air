import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CopyCommand } from "./CopyCommand";
import { Features, Install } from "./Sections";

/** 반응형 분기는 클래스로만 확인한다(실제 모양은 사람이 화면으로 본다) */
function classOf(html: string, testId: string): string {
  return new RegExp(`data-testid="${testId}" class="([^"]*)"`).exec(html)?.[1] ?? "";
}

describe("소개 페이지 반응형", () => {
  it("기능 카드: 1열 → sm 2열 → lg 3열, 카드는 줄어들 수 있게(min-w-0)", () => {
    const html = renderToStaticMarkup(<Features />);
    const grid = classOf(html, "features");
    expect(grid).toContain("sm:grid-cols-2");
    expect(grid).toContain("lg:grid-cols-3");
    expect(html.match(/<li class="[^"]*min-w-0/g)).toHaveLength(6);
  });

  it("설치 안내: 태블릿까지 세로, lg 부터 두 칸, 칸은 줄어들 수 있게", () => {
    const html = renderToStaticMarkup(<Install />);
    const grid = classOf(html, "install");
    expect(grid).toContain("lg:grid-cols-2");
    expect(grid).not.toContain("md:grid-cols-2");
    expect(html.match(/<div class="flex min-w-0 flex-col gap-3 rounded-xl/g)).toHaveLength(2);
  });

  it("명령 블록: 안쪽에서만 가로 스크롤, 복사 버튼은 글자 밖 오른쪽 위", () => {
    const html = renderToStaticMarkup(
      <CopyCommand command="xattr -dr com.apple.quarantine /Applications/LOL.AIR.app" />,
    );
    expect(html).toMatch(/^<div class="relative min-w-0/);
    expect(html).toMatch(/<pre class="[^"]*overflow-x-auto[^"]*pr-11/);
    expect(html).toMatch(/<button[^>]*class="absolute top-1\.5 right-1\.5/);
  });

  it("설치 단계 문구는 해요체·조사 붙여 쓰기", () => {
    const html = renderToStaticMarkup(<Install />);
    expect(html).not.toMatch(/니다/);
    expect(html).not.toMatch(/ (를|을|에|가|와) /);
  });
});
