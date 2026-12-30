import { LcuEventSchema } from "@lol-air/shared";
import { useEffect, useRef } from "react";
import { onLcuEvent } from "../../lib/tauri";
import { useConnectionStore } from "../connection/store";
import { useNavigationStore } from "../navigation/store";
import { useChampSelect } from "../runes/useChampSelect";
import { useSelectedChampionStore } from "./store";

const GAMEFLOW_PHASE_URI = "/lol-gameflow/v1/gameflow-phase";

/**
 * 챔피언 선택 상태를 선택 챔피언 저장소에 반영하고,
 * 챔피언 선택마다 챔피언을 처음 고를 때 한 번 선택 챔피언 화면으로 옮긴다. 앱에서 한 번만 쓴다.
 */
export function useSelectedChampionSync() {
  const view = useChampSelect().data;
  const connected = useConnectionStore((state) => state.status === "connected");
  const navigatedThisSelect = useRef(false);

  useEffect(() => {
    if (!view) return;
    useSelectedChampionStore.getState().update(view);
    if (!view.active) {
      navigatedThisSelect.current = false;
      return;
    }
    if (view.championId !== null && !navigatedThisSelect.current) {
      navigatedThisSelect.current = true;
      useNavigationStore.getState().navigate("champion");
    }
  }, [view]);

  useEffect(() => {
    if (connected) return;
    navigatedThisSelect.current = false;
    useSelectedChampionStore.getState().clear();
  }, [connected]);

  useEffect(
    () =>
      onLcuEvent((payload) => {
        const parsed = LcuEventSchema.safeParse(payload);
        if (!parsed.success || parsed.data.uri !== GAMEFLOW_PHASE_URI) return;
        if (typeof parsed.data.data === "string") {
          useSelectedChampionStore.getState().setPhase(parsed.data.data);
        }
      }),
    [],
  );
}
