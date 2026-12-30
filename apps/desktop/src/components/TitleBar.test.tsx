import { fireEvent, render, screen, within } from "@testing-library/react";
import { TitleBar } from "./TitleBar";

const appWindow = vi.hoisted(() => ({
  startDragging: vi.fn(() => Promise.resolve()),
  minimize: vi.fn(() => Promise.resolve()),
  toggleMaximize: vi.fn(() => Promise.resolve()),
  close: vi.fn(() => Promise.resolve()),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => appWindow,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("TitleBar", () => {
  it("가운데에 LOL.AIR 를 보여 준다", () => {
    render(<TitleBar platform="macos" />);
    const logo = within(screen.getByRole("banner")).getByRole("img", { name: "LOL.AIR" });
    expect(logo.tagName.toLowerCase()).toBe("svg");
    expect(screen.getByRole("banner")).toHaveClass("h-[28px]");
  });

  it("Mac 에서는 창 버튼을 그리지 않는다 (OS 신호등 버튼 사용)", () => {
    render(<TitleBar platform="macos" />);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("Windows 에서는 최소화·닫기 버튼 2개만 (창 크기 고정이라 최대화 없음)", () => {
    render(<TitleBar platform="windows" />);
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "창 최대화" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "창 최소화" }));
    fireEvent.click(screen.getByRole("button", { name: "창 닫기" }));

    expect(appWindow.minimize).toHaveBeenCalledTimes(1);
    expect(appWindow.close).toHaveBeenCalledTimes(1);
    expect(appWindow.toggleMaximize).not.toHaveBeenCalled();
  });

  it("바를 누르고 끌면 창을 옮긴다", () => {
    render(<TitleBar platform="windows" />);
    fireEvent.mouseDown(screen.getByRole("banner"), { button: 0, detail: 1 });
    expect(appWindow.startDragging).toHaveBeenCalledTimes(1);
  });

  it("바를 더블클릭해도 최대화하지 않는다", () => {
    render(<TitleBar platform="macos" />);
    fireEvent.mouseDown(screen.getByRole("banner"), { button: 0, detail: 2 });
    fireEvent.doubleClick(screen.getByRole("banner"));
    expect(appWindow.toggleMaximize).not.toHaveBeenCalled();
  });

  it("창 버튼을 눌러도 끌기는 시작하지 않는다", () => {
    render(<TitleBar platform="windows" />);
    fireEvent.mouseDown(screen.getByRole("button", { name: "창 닫기" }), { button: 0, detail: 1 });
    expect(appWindow.startDragging).not.toHaveBeenCalled();
  });
});
