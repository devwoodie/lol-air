import { create } from "zustand";

/** "나중에" 누르면 이번 실행 동안만 숨긴다 (저장하지 않음, 트레이 메뉴는 그대로) */
export const useUpdateNoticeStore = create<{ dismissed: boolean; dismiss: () => void }>()(
  (set) => ({
    dismissed: false,
    dismiss: () => set({ dismissed: true }),
  }),
);
