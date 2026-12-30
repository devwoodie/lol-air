import type { ChampSelectView } from "@lol-air/shared";
import { create } from "zustand";

interface SelectedChampionState {
  /** 마지막으로 챔피언을 고른 챔피언 선택 상태 (선택이 끝나도 남긴다) */
  view: ChampSelectView | null;
  /** 그 챔피언 선택이 끝났는지 (게임 시작·게임 중·게임 끝) */
  ended: boolean;
  /** 게임 단계 (lcu://event 의 gameflow-phase) */
  phase: string | null;
  update: (view: ChampSelectView) => void;
  setPhase: (phase: string) => void;
  clear: () => void;
}

/**
 * 선택 챔피언 메뉴·화면의 상태. 챔피언 선택 중 고른(확정 또는 고르려는) 챔피언을 기억하고,
 * 선택이 끝나도 다음 선택에서 새 챔피언을 고를 때까지 남긴다. 롤 연결이 끊기면 비운다.
 */
export const useSelectedChampionStore = create<SelectedChampionState>()((set, get) => ({
  view: null,
  ended: false,
  phase: null,
  update: (view) => {
    if (view.active && view.championId !== null) {
      set({ view, ended: false });
    } else if (!view.active && get().view) {
      set({ ended: true });
    }
  },
  setPhase: (phase) => set({ phase }),
  clear: () => set({ view: null, ended: false, phase: null }),
}));
