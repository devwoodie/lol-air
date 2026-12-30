import { getCurrentWindow } from "@tauri-apps/api/window";
import type { MouseEvent } from "react";
import { detectPlatform, type Platform } from "../lib/platform";
import { Logo } from "./Logo";
import { WindowControls } from "./WindowControls";

/** Mac 기본 위치 신호등 버튼이 차지하는 왼쪽 폭. 바 높이 28px 은 macOS 기본 제목 표시줄과 같아 신호등이 세로 가운데에 온다. */
const MAC_TRAFFIC_LIGHT_INSET = "pl-[70px]";

/**
 * 직접 그린 타이틀 바. 바 전체가 창 끌기 영역이다. 창 크기가 고정(960x640)이라 더블클릭 최대화는 없다.
 * data-tauri-drag-region 은 더블클릭 최대화까지 함께 처리하므로 쓰지 않고, 끌기만 이 핸들러에서 한다.
 */
export function TitleBar({ platform = detectPlatform() }: { platform?: Platform }) {
  const isMac = platform === "macos";

  function handleMouseDown(event: MouseEvent<HTMLElement>) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button")) return;
    void getCurrentWindow().startDragging();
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
