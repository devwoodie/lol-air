import { QueueSearchSchema, type QueueSearch } from "@lol-air/shared";
import { useEffect, useState } from "react";
import { onQueueSearch, queueSearchApi } from "../../lib/tauri";
import { RadarDot, StatusBar, useExitTransition } from "../../components/StatusBar";
import { queueSearchParts } from "./queueSearch";

const TICK_MS = 1_000;

/** Rust 가 가진 매칭 상태: 처음 한 번 받고 matchmaking://search 로 바뀔 때마다 */
function useQueueSearch(): QueueSearch {
  const [search, setSearch] = useState<QueueSearch>(null);
  useEffect(() => {
    let alive = true;
    const accept = (payload: unknown) => {
      const parsed = QueueSearchSchema.safeParse(payload);
      if (alive && parsed.success) setSearch(parsed.data);
    };
    const unsubscribe = onQueueSearch(accept);
    queueSearchApi.current().then(accept, () => {});
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);
  return search;
}

/** 찾는 동안 1초마다 다시 그린다 (이벤트 사이에도 부드럽게) */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/** 홈 상단 한 줄: 매칭 중 2:31 · 예상 3:00. 게임이 잡히거나 취소되면 사라진다 */
export function QueueSearchBanner() {
  const search = useQueueSearch();
  const { shown, leaving } = useExitTransition(search);
  const now = useNow(search !== null);
  if (!shown) return null;
  const { elapsed, estimate } = queueSearchParts(shown, now);
  return (
    <StatusBar tone="searching" leaving={leaving}>
      <RadarDot />
      <span className="font-medium text-air-text">매칭 중</span>{" "}
      <span className="font-logo text-[13px] font-bold text-air-accent tabular-nums">
        {elapsed}
      </span>
      {estimate && (
        <>
          <span className="sr-only"> · </span>
          <span className="ml-auto text-[11px] text-air-muted tabular-nums">{estimate}</span>
        </>
      )}
    </StatusBar>
  );
}
