import { act, render, screen } from "@testing-library/react";
import { BAR_EXIT_MS } from "../../components/StatusBar";
import { onQueueSearch, queueSearchApi } from "../../lib/tauri";
import { formatClock, queueSearchText } from "./queueSearch";
import { QueueSearchBanner } from "./QueueSearchBanner";

vi.mock("../../lib/tauri", () => ({
  onQueueSearch: vi.fn(),
  queueSearchApi: { current: vi.fn() },
}));

const NOW = new Date("2026-12-31T12:00:00Z").getTime();
let emit: (payload: unknown) => void = () => {};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.mocked(queueSearchApi.current).mockResolvedValue(null);
  vi.mocked(onQueueSearch).mockImplementation((handler) => {
    emit = handler;
    return () => {};
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("매칭 대기 시간 문구", () => {
  it("분:초, 예상 시간", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(151.9)).toBe("2:31");
    expect(formatClock(3751)).toBe("1:02:31");
    expect(queueSearchText({ startedAt: NOW - 151_000, estimatedSec: 180 }, NOW)).toBe(
      "매칭 중 2:31 · 예상 3:00",
    );
    expect(queueSearchText({ startedAt: NOW - 5_000, estimatedSec: null }, NOW)).toBe(
      "매칭 중 0:05",
    );
  });
});

describe("매칭 중 한 줄", () => {
  it("평소엔 없고, 찾기 시작하면 1초마다 늘고, 잡히거나 취소되면 사라진다", async () => {
    render(<QueueSearchBanner />);
    await act(async () => {});
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    act(() => emit({ startedAt: NOW - 151_000, estimatedSec: 180 }));
    const bar = screen.getByRole("status");
    expect(bar).toHaveTextContent("매칭 중 2:31 · 예상 3:00");
    expect(bar).toHaveAttribute("data-tone", "searching");
    expect(bar).toHaveClass("animate-bar-in");
    // 경과 시간은 로고 글꼴·글래시어로 가장 눈에 띄게
    expect(screen.getByText("2:31")).toHaveClass("font-logo", "text-air-accent");
    act(() => vi.advanceTimersByTime(2_000));
    expect(screen.getByRole("status")).toHaveTextContent("매칭 중 2:33 · 예상 3:00");

    act(() => emit(null));
    expect(screen.getByRole("status")).toHaveClass("animate-bar-out");
    act(() => vi.advanceTimersByTime(BAR_EXIT_MS));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("창을 매칭 중에 열면 지금 상태를 받아 보인다", async () => {
    vi.mocked(queueSearchApi.current).mockResolvedValue({
      startedAt: NOW - 60_000,
      estimatedSec: null,
    });
    render(<QueueSearchBanner />);
    await act(async () => {});
    expect(screen.getByRole("status")).toHaveTextContent("매칭 중 1:00");
  });
});
