import { create } from "zustand";

export type Page = "home" | "search" | "champion" | "matches" | "settings";

interface NavigationState {
  page: Page;
  /** 전적 화면을 열 때 한 번 펼칠 경기 (홈 최근 전적에서 줄을 누름). 전적 화면이 읽고 비운다 */
  pendingMatchId: number | null;
  /** 소환사 검색 화면이 바로 검색할 이름#태그 (경기 상세에서 이름을 누름). 검색 화면이 읽고 비운다 */
  pendingSearch: string | null;
  navigate: (page: Page) => void;
  /** 전적 화면으로 가면서 그 경기를 펼친 상태로 */
  openMatch: (gameId: number) => void;
  takePendingMatch: () => number | null;
  /** 소환사 검색으로 가면서 그 이름#태그로 바로 검색 */
  openSearch: (riotId: string) => void;
  takePendingSearch: () => string | null;
  reset: () => void;
}

/** 지금 보고 있는 화면. 라우터 없이 이 값 하나로 바꾼다. 마지막 화면은 기억하지 않는다. */
export const useNavigationStore = create<NavigationState>()((set, get) => ({
  page: "home",
  pendingMatchId: null,
  pendingSearch: null,
  navigate: (page) => set({ page, pendingMatchId: null, pendingSearch: null }),
  openMatch: (gameId) => set({ page: "matches", pendingMatchId: gameId }),
  takePendingMatch: () => {
    const gameId = get().pendingMatchId;
    if (gameId !== null) set({ pendingMatchId: null });
    return gameId;
  },
  openSearch: (riotId) => set({ page: "search", pendingSearch: riotId }),
  takePendingSearch: () => {
    const riotId = get().pendingSearch;
    if (riotId !== null) set({ pendingSearch: null });
    return riotId;
  },
  reset: () => set({ page: "home", pendingMatchId: null, pendingSearch: null }),
}));
