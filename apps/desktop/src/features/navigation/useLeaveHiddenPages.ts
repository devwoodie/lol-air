import { useEffect } from "react";
import { useConnectionStore } from "../connection/store";
import { CONNECTION_PAGES } from "./items";
import { useNavigationStore } from "./store";

/** 연결이 끊기면 숨겨지는 화면(전적·룬)에서 홈으로 나간다. 앱에서 한 번만 쓴다. */
export function useLeaveHiddenPages() {
  const connected = useConnectionStore((state) => state.status === "connected");
  useEffect(() => {
    if (connected) return;
    const { page, navigate } = useNavigationStore.getState();
    if (CONNECTION_PAGES.has(page)) navigate("home");
  }, [connected]);
}
