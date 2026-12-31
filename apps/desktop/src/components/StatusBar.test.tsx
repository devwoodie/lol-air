import { render } from "@testing-library/react";
import { RadarDot, StatusBar } from "./StatusBar";

describe("상태 바", () => {
  it("찾는 중에만 빛 띠, 움직임 줄이기면 빛 띠·점 퍼짐·등장 애니메이션 없음", () => {
    const { container, rerender } = render(
      <StatusBar tone="searching">
        <RadarDot />
        매칭 중
      </StatusBar>,
    );
    const bar = container.firstElementChild as HTMLElement;
    expect(bar).toHaveClass("h-9", "rounded-lg", "motion-reduce:animate-none");
    const shimmer = container.querySelector(".animate-bar-shimmer");
    expect(shimmer).toHaveClass("motion-reduce:hidden");
    expect(container.querySelector(".animate-radar-ping")).toHaveClass("motion-reduce:hidden");

    rerender(<StatusBar tone="found">게임을 찾았어요</StatusBar>);
    expect(container.querySelector(".animate-bar-shimmer")).toBeNull();
    expect(container.querySelector(".animate-bar-pulse")).toHaveClass("motion-reduce:hidden");
  });
});
