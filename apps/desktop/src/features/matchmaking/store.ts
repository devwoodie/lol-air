import { create } from "zustand";

export type ReadyCheckBannerState =
  { kind: "found"; autoAcceptAt?: number } | { kind: "accepted" } | { kind: "declined" };

interface ReadyCheckStore {
  banner: ReadyCheckBannerState | null;
  show: (banner: ReadyCheckBannerState) => void;
  clear: () => void;
}

/** 홈 상단 "게임을 찾았어요" 한 줄 */
export const useReadyCheckStore = create<ReadyCheckStore>()((set) => ({
  banner: null,
  show: (banner) => set({ banner }),
  clear: () => set({ banner: null }),
}));
