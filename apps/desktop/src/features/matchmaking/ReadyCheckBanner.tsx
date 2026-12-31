import { BellRing, CircleCheck, CircleX } from "lucide-react";
import { useEffect, useState } from "react";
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

/** 홈 상단 한 줄: 게임을 찾았어요 · N초 뒤 자동 수락 → 수락했어요 */
export function ReadyCheckBanner() {
  const banner = useReadyCheckStore((state) => state.banner);
  const seconds = useSecondsUntil(banner?.kind === "found" ? banner.autoAcceptAt : undefined);
  if (!banner) return null;

  const {
    icon: Icon,
    tone,
    text,
  } = banner.kind === "found"
    ? {
        icon: BellRing,
        tone: "text-air-accent",
        text:
          seconds === null
            ? "게임을 찾았어요"
            : `게임을 찾았어요 · ${seconds > 0 ? `${seconds}초 뒤 자동 수락` : "자동 수락하는 중"}`,
      }
    : banner.kind === "accepted"
      ? { icon: CircleCheck, tone: "text-air-win", text: "수락했어요" }
      : { icon: CircleX, tone: "text-air-loss", text: "거절했어요" };

  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-lg bg-air-surface px-3 py-2 text-xs text-air-text"
    >
      <Icon className={`size-3.5 shrink-0 ${tone}`} aria-hidden />
      {text}
    </div>
  );
}
