import type { ConnectionStatus } from "@lol-air/shared";
import { create } from "zustand";

interface ConnectionState {
  status: ConnectionStatus;
  setStatus: (status: ConnectionStatus) => void;
  reset: () => void;
}

/** 롤 클라이언트 연결 상태. Rust 감시 작업이 보내는 lcu://status 를 따른다. */
export const useConnectionStore = create<ConnectionState>()((set) => ({
  status: "waiting",
  setStatus: (status) => set({ status }),
  reset: () => set({ status: "waiting" }),
}));
