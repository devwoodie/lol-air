import { DEFAULT_SETTINGS, ReadyCheckEventSchema, type Settings } from "@lol-air/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { playChime } from "../../lib/chime";
import { onReadyCheck } from "../../lib/tauri";
import { SETTINGS_KEY } from "../settings/useSettings";
import { useReadyCheckStore } from "./store";

/** 수락·거절 표시가 남아 있는 시간 */
export const RESULT_VISIBLE_MS = 4_000;

/**
 * matchmaking://ready-check 를 한 줄 상태로 바꾸고, 게임을 찾으면 효과음을 낸다. 앱에서 한 번만 쓴다(다른 화면에 있어도 받도록).
 * 수락·거절은 잠시 보인 뒤 사라지고, 응답 없이 끝난 수락 창은 바로 사라진다.
 */
export function useReadyCheckSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    /** 게임 잡힘 알림이 켜져 있을 때만 소리 (설정을 아직 못 받았으면 기본값) */
    const playFound = () => {
      const settings = queryClient.getQueryData<Settings>(SETTINGS_KEY) ?? DEFAULT_SETTINGS;
      if (settings.matchFoundNotify.enabled) playChime(settings.matchFoundSound);
    };

    const { show, clear } = useReadyCheckStore.getState();
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const stopHideTimer = () => clearTimeout(hideTimer);

    const unsubscribe = onReadyCheck((payload) => {
      const parsed = ReadyCheckEventSchema.safeParse(payload);
      if (!parsed.success) return;
      const { state, playerResponse, autoAcceptAt } = parsed.data;

      if (playerResponse === "Accepted" || playerResponse === "Declined") {
        show({ kind: playerResponse === "Accepted" ? "accepted" : "declined" });
        stopHideTimer();
        hideTimer = setTimeout(clear, RESULT_VISIBLE_MS);
        return;
      }
      if (state === "InProgress") {
        stopHideTimer();
        // 같은 수락 창에 다시 와도 소리는 처음 한 번만
        const alreadyFound = useReadyCheckStore.getState().banner?.kind === "found";
        show({ kind: "found", autoAcceptAt });
        if (!alreadyFound) playFound();
        return;
      }
      // 수락 창이 끝남: 결과 표시는 타이머가 지우고, 찾음 표시는 바로 지운다
      if (useReadyCheckStore.getState().banner?.kind === "found") clear();
    });

    return () => {
      unsubscribe();
      stopHideTimer();
    };
  }, [queryClient]);
}
