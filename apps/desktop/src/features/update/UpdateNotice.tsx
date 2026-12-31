import { ArrowUpCircle } from "lucide-react";
import { useInstallUpdate, useUpdateStatus } from "./queries";
import { useUpdateNoticeStore } from "./store";

const BUTTON =
  "rounded-md px-2 py-1 text-[11px] focus-visible:outline-2 focus-visible:outline-air-accent disabled:opacity-60";

/**
 * 업데이트 준비됨 알림: 본문 오른쪽 아래에 떠 있는 작은 알림(화면 배치를 밀지 않는다).
 * "나중에"는 이번 실행 동안만 숨긴다.
 */
export function UpdateNotice() {
  const { data: status } = useUpdateStatus();
  const dismissed = useUpdateNoticeStore((state) => state.dismissed);
  const dismiss = useUpdateNoticeStore((state) => state.dismiss);
  const { install, installAnyway, confirmInGame, failed, isPending } = useInstallUpdate();

  if (!status?.readyVersion || dismissed) return null;
  return (
    <div
      role="status"
      aria-label="업데이트"
      className="pointer-events-auto absolute right-4 bottom-4 z-30 flex max-w-[420px] flex-col gap-1.5 rounded-xl bg-air-surface-2 px-3 py-2.5 shadow-lg"
    >
      <div className="flex items-center gap-2">
        <ArrowUpCircle className="size-4 shrink-0 text-air-accent" aria-hidden />
        <span className="text-xs text-air-text">새 버전 {status.readyVersion}</span>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={dismiss}
            className={`${BUTTON} text-air-muted hover:text-air-text`}
          >
            나중에
          </button>
          {!confirmInGame && (
            <button
              type="button"
              onClick={install}
              disabled={isPending}
              className={`${BUTTON} bg-air-accent font-medium text-air-on-accent`}
            >
              다시 시작해서 업데이트
            </button>
          )}
        </div>
      </div>
      {confirmInGame && (
        <div className="flex items-center gap-2 text-[11px] text-air-muted">
          게임이 끝난 뒤에 업데이트할게요
          <button
            type="button"
            onClick={installAnyway}
            disabled={isPending}
            className={`${BUTTON} ml-auto text-air-text hover:bg-air-surface`}
          >
            그래도 지금 업데이트
          </button>
        </div>
      )}
      {failed && <p className="text-[11px] text-air-loss">업데이트를 설치하지 못했어요</p>}
    </div>
  );
}
