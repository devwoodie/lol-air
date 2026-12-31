import { BellRing, CircleCheck, CircleX } from "lucide-react";
import { useEffect, useState } from "react";
import { StatusBar, useExitTransition } from "../../components/StatusBar";
import { useReadyCheckStore } from "./store";

const TICK_MS = 250;

/** 자동 수락까지 남은 초 (올림) */
function useSecondsUntil(target: number | undefined): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (target === undefined) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [target]);
  return target === undefined ? null : Math.max(0, Math.ceil((target - now) / 1000));
}

/** 홈 상단 한 줄: 게임을 찾았어요 · N초 뒤 자동 수락 → 수락했어요 (매칭 중 줄과 같은 바, 잡힘은 진하게 한 번 빛남) */
export function ReadyCheckBanner() {
  const banner = useReadyCheckStore((state) => state.banner);
  const { shown, leaving } = useExitTransition(banner);
  const seconds = useSecondsUntil(shown?.kind === "found" ? shown.autoAcceptAt : undefined);
  if (!shown) return null;

  if (shown.kind === "found") {
    return (
      <StatusBar tone="found" leaving={leaving}>
        <BellRing className="size-3.5 shrink-0 text-air-accent" aria-hidden />
        <span className="font-medium text-air-text">게임을 찾았어요</span>
        {seconds !== null && (
          <span className="text-air-muted">
            {" · "}
            {seconds > 0 ? `${seconds}초 뒤 자동 수락` : "자동 수락하는 중"}
          </span>
        )}
      </StatusBar>
    );
  }
  const accepted = shown.kind === "accepted";
  const Icon = accepted ? CircleCheck : CircleX;
  return (
    <StatusBar tone="result" leaving={leaving}>
      <Icon
        className={`size-3.5 shrink-0 ${accepted ? "text-air-win" : "text-air-loss"}`}
        aria-hidden
      />
      <span className="font-medium text-air-text">{accepted ? "수락했어요" : "거절했어요"}</span>
    </StatusBar>
  );
}
