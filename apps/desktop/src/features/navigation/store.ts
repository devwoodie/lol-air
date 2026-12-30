import { create } from "zustand";

export type Page = "home" | "search" | "champion" | "matches" | "settings";

interface NavigationState {
  page: Page;
  navigate: (page: Page) => void;
  reset: () => void;
}

/** 지금 보고 있는 화면. 라우터 없이 이 값 하나로 바꾼다. 마지막 화면은 기억하지 않는다. */
export const useNavigationStore = create<NavigationState>()((set) => ({
  page: "home",
  navigate: (page) => set({ page }),
  reset: () => set({ page: "home" }),
}));
