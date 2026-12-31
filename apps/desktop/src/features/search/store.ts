import { create } from "zustand";

/**
 * 소환사 검색 화면 상태. 다른 메뉴에 갔다 와도(화면이 내려갔다 다시 올라와도) 그대로 둔다.
 * 앱 실행 중에만 메모리에 있고 저장하지 않는다(껐다 켜면 처음부터, 최근 검색 목록만 따로 남음).
 */
interface SearchState {
  /** 검색창 글자 */
  text: string;
  /** 지금 보고 있는 소환사 이름#태그 */
  riotId: string | null;
  /** "← 이전 소환사" 스택 */
  history: string[];
  /** 펼친 경기 matchId */
  expanded: string | null;
  /** 본문(main) 스크롤 위치 */
  scrollTop: number;
  setText: (text: string) => void;
  /** 새 소환사로: 펼친 경기·스크롤은 처음부터. pushHistory 면 지금 소환사를 이전에 쌓는다 */
  show: (riotId: string, pushHistory: boolean) => void;
  /** 이전 소환사로 (스택에서 꺼낸 이름을 돌려줌) */
  popHistory: () => string | null;
  setExpanded: (matchId: string | null) => void;
  setScrollTop: (scrollTop: number) => void;
  clear: () => void;
}

const INITIAL = { text: "", riotId: null, history: [], expanded: null, scrollTop: 0 };

export const useSearchStore = create<SearchState>()((set, get) => ({
  ...INITIAL,
  setText: (text) => set({ text }),
  show: (riotId, pushHistory) => {
    const current = get().riotId;
    const changed = current?.toLowerCase() !== riotId.toLowerCase();
    set({
      text: riotId,
      riotId,
      history: pushHistory && current && changed ? [...get().history, current] : get().history,
      expanded: changed ? null : get().expanded,
      scrollTop: changed ? 0 : get().scrollTop,
    });
  },
  popHistory: () => {
    const previous = get().history.at(-1) ?? null;
    if (previous) set({ history: get().history.slice(0, -1) });
    return previous;
  },
  setExpanded: (expanded) => set({ expanded }),
  setScrollTop: (scrollTop) => set({ scrollTop }),
  clear: () => set(INITIAL),
}));
