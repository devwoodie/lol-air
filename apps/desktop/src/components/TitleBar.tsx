import { getCurrentWindow } from "@tauri-apps/api/window";
import type { MouseEvent } from "react";
import { detectPlatform, type Platform } from "../lib/platform";
import { Logo } from "./Logo";
import { WindowControls } from "./WindowControls";

/** Mac 기본 위치 신호등 버튼이 차지하는 왼쪽 폭. 바 높이 28px 은 macOS 기본 제목 표시줄과 같아 신호등이 세로 가운데에 온다. */
const MAC_TRAFFIC_LIGHT_INSET = "pl-[70px]";

/**
 * 직접 그린 타이틀 바. 바 전체가 창 끌기 영역이고, 더블클릭하면 최대화를 토글한다.
 * data-tauri-drag-region 을 함께 달면 Tauri 기본 처리와 겹쳐 끌기·최대화가 두 번 실행되므로,
 * 끌기·더블클릭은 이 핸들러에서만 처리한다.
 */
export function TitleBar({ platform = detectPlatform() }: { platform?: Platform }) {
  const isMac = platform === "macos";

  function handleMouseDown(event: MouseEvent<HTMLElement>) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button")) return;
    const appWindow = getCurrentWindow();
    if (event.detail === 2) {
      void appWindow.toggleMaximize();
    } else {
      void appWindow.startDragging();
    }
  }

  return (
    <header
      onMouseDown={handleMouseDown}
      className={`relative flex h-[28px] shrink-0 items-center justify-end bg-air-side ${isMac ? MAC_TRAFFIC_LIGHT_INSET : ""}`}
    >
      <Logo className="pointer-events-none absolute left-1/2 -translate-x-1/2" />
      {!isMac && <WindowControls />}
    </header>
  );
}
