import { ConnectionStatusSchema } from "@lol-air/shared";
import { useEffect } from "react";
import { lcu, onLcuStatus } from "../../lib/tauri";
import { useConnectionStore } from "./store";

/** 앱 시작 때 현재 상태를 받고, 이후 lcu://status 이벤트를 따른다. */
export function useConnectionSync() {
  const setStatus = useConnectionStore((state) => state.setStatus);

  useEffect(() => {
    let active = true;
    let receivedEvent = false;

    const unsubscribe = onLcuStatus((payload) => {
      const parsed = ConnectionStatusSchema.safeParse(payload);
      if (!parsed.success) return;
      receivedEvent = true;
      setStatus(parsed.data);
    });

    lcu
      .status()
      .then((payload) => {
        const parsed = ConnectionStatusSchema.safeParse(payload);
        // 처음 값보다 이벤트가 먼저 왔으면 이벤트가 더 새 값이다
        if (active && !receivedEvent && parsed.success) setStatus(parsed.data);
      })
      .catch(() => {
        // 상태를 못 받으면 대기 화면 그대로 두고 이벤트를 기다린다
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [setStatus]);
}
