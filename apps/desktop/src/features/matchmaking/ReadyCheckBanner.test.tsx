import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render as rtlRender, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { onReadyCheck } from "../../lib/tauri";
import { BAR_EXIT_MS } from "../../components/StatusBar";
import { ReadyCheckBanner } from "./ReadyCheckBanner";
import { useReadyCheckStore } from "./store";
import { useReadyCheckSync } from "./useReadyCheckSync";

vi.mock("../../lib/tauri", () => ({ onReadyCheck: vi.fn() }));
vi.mock("../../lib/chime", () => ({ playChime: vi.fn() }));

function render(ui: ReactElement) {
  return rtlRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

let emit: (payload: unknown) => void = () => {};

function Harness() {
  useReadyCheckSync();
  return <ReadyCheckBanner />;
}

const NOW = new Date("2026-12-30T12:00:00Z").getTime();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  useReadyCheckStore.getState().clear();
  vi.mocked(onReadyCheck).mockImplementation((handler) => {
    emit = handler;
    return () => {};
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("게임 잡힘 상태 한 줄", () => {
  it("평소에는 아무것도 없다", () => {
    render(<Harness />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("자동 수락이면 남은 시간을 세고, 수락하면 바뀐 뒤 몇 초 뒤 사라진다", () => {
    render(<Harness />);
    act(() => emit({ state: "InProgress", playerResponse: "None", autoAcceptAt: NOW + 2_000 }));
    expect(screen.getByRole("status")).toHaveTextContent("게임을 찾았어요 · 2초 뒤 자동 수락");
    // 잡힘은 진한 바 + 한 번 빛남
    expect(screen.getByRole("status")).toHaveAttribute("data-tone", "found");

    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByRole("status")).toHaveTextContent("1초 뒤 자동 수락");

    act(() => emit({ state: "InProgress", playerResponse: "Accepted" }));
    expect(screen.getByRole("status")).toHaveTextContent("수락했어요");
    expect(screen.getByRole("status")).toHaveAttribute("data-tone", "result");

    // 수락 창이 바로 닫혀도 "수락했어요" 는 잠시 남는다
    act(() => emit({ state: "None", playerResponse: "None" }));
    expect(screen.getByRole("status")).toHaveTextContent("수락했어요");

    act(() => vi.advanceTimersByTime(4_000));
    // 사라지는 애니메이션 동안만 남는다
    expect(screen.getByRole("status")).toHaveClass("animate-bar-out");
    act(() => vi.advanceTimersByTime(BAR_EXIT_MS));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("자동 수락이 꺼져 있으면 찾았다는 것만", () => {
    render(<Harness />);
    act(() => emit({ state: "InProgress", playerResponse: "None" }));
    expect(screen.getByRole("status")).toHaveTextContent("게임을 찾았어요");
    expect(screen.getByRole("status")).not.toHaveTextContent("자동 수락");
  });

  it("직접 거절하면 거절했어요", () => {
    render(<Harness />);
    act(() => emit({ state: "InProgress", playerResponse: "None" }));
    act(() => emit({ state: "InProgress", playerResponse: "Declined" }));
    expect(screen.getByRole("status")).toHaveTextContent("거절했어요");
  });

  it("응답 없이 수락 창이 끝나면 바로 사라진다 (사라지는 애니메이션 200ms)", () => {
    render(<Harness />);
    act(() => emit({ state: "InProgress", playerResponse: "None" }));
    act(() => emit({ state: "Invalid", playerResponse: "None" }));
    expect(screen.getByRole("status")).toHaveClass("animate-bar-out");
    act(() => vi.advanceTimersByTime(BAR_EXIT_MS));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
