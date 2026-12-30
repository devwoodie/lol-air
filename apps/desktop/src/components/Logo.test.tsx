import { LOCKUP, WIND_PATH, WORDMARK } from "@lol-air/shared";
import { render, screen } from "@testing-library/react";
import { Logo } from "./Logo";

function renderLogo(size?: "sm" | "lg") {
  render(<Logo size={size} />);
  return screen.getByRole("img", { name: "LOL.AIR" });
}

describe("Logo", () => {
  it("LOL.AIR 라는 이름의 이미지(svg 하나)로 그린다", () => {
    const logo = renderLogo();
    expect(logo.tagName.toLowerCase()).toBe("svg");
    expect(logo).toHaveAttribute("viewBox", `0 0 ${LOCKUP.width} ${LOCKUP.height}`);
  });

  it("왼쪽에 한 줄 바람 아이콘을 대표 색 선으로 그린다", () => {
    const logo = renderLogo();
    const wind = logo.querySelector(`path[d="${WIND_PATH}"]`);
    expect(wind).not.toBeNull();
    expect(wind).toHaveClass("stroke-air-accent");
  });

  it("글자는 Exo 2 윤곽선 path: LOL 은 본문색, .AIR 는 대표 색", () => {
    const logo = renderLogo();
    expect(logo.querySelector(`path[d="${WORDMARK.lol}"]`)).toHaveClass("fill-air-text");
    expect(logo.querySelector(`path[d="${WORDMARK.air}"]`)).toHaveClass("fill-air-accent");
  });

  it("크기는 높이로 정한다: 타이틀 바 10px, 메인 24px", () => {
    expect(renderLogo("lg")).toHaveClass("h-6", "w-auto");
  });

  it("기본(sm)은 타이틀 바용 10px", () => {
    expect(renderLogo()).toHaveClass("h-2.5", "w-auto");
  });

  it("기본은 움직이지 않는다", () => {
    const logo = renderLogo();
    expect(logo.querySelector("[class*='animate-']")).toBeNull();
  });

  it("animated 면 바람을 왼쪽부터 그리고(pathLength 1) 글자가 밀려온다", () => {
    render(<Logo size="lg" animated />);
    const logo = screen.getByRole("img", { name: "LOL.AIR" });
    const wind = logo.querySelector(`path[d="${WIND_PATH}"]`);
    expect(wind).toHaveAttribute("pathLength", "1");
    expect(wind).toHaveClass("animate-logo-wind", "motion-reduce:animate-none");
    const word = logo.querySelector(".animate-logo-word");
    expect(word).toHaveClass("motion-reduce:animate-none");
    expect(word?.querySelector(`path[d="${WORDMARK.lol}"]`)).not.toBeNull();
  });
});
