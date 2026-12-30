import { useEffect, useRef } from "react";
import { useNavigationStore } from "../navigation/store";
import { useChampSelect } from "./useChampSelect";

/**
 * 챔피언 선택이 시작되면 한 번 룬 화면으로 옮긴다.
 * 그 뒤 사용자가 다른 메뉴로 가거나 챔피언 선택이 끝나도 화면은 그대로 둔다. 앱에서 한 번만 쓴다.
 */
export function useOpenRunesOnChampSelect() {
  const active = useChampSelect().data?.active ?? false;
  const wasActive = useRef(false);
  useEffect(() => {
    if (active && !wasActive.current) useNavigationStore.getState().navigate("runes");
    wasActive.current = active;
  }, [active]);
}
