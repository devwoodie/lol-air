import { useInstallUpdate, useCheckUpdate, useUpdateStatus } from "./queries";

const BUTTON =
  "rounded-md px-2 py-0.5 text-[11px] text-air-text hover:bg-air-surface-2 focus-visible:outline-2 focus-visible:outline-air-accent disabled:opacity-60";

/** 설정 → 정보의 "버전" 줄: 지금 버전 + 업데이트 상태와 버튼 */
export function UpdateVersionRow() {
  const { data: status } = useUpdateStatus();
  const check = useCheckUpdate();
  const { install, installAnyway, confirmInGame, failed, isPending } = useInstallUpdate();

  const state = !status
    ? null
    : !status.enabled
      ? "개발 버전"
      : status.readyVersion
        ? `새 버전 ${status.readyVersion} 있음`
        : status.checking || check.isPending
          ? "확인하는 중이에요"
          : status.upToDate
            ? "최신 버전이에요"
            : null;

  return (
    <div className="flex flex-col gap-1 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-air-text">버전</span>
        <div className="flex items-center gap-2">
          {state && <span className="text-[11px] text-air-faint">{state}</span>}
          <span className="text-xs text-air-muted">{status?.currentVersion ?? "—"}</span>
          {status?.enabled && status.readyVersion && (
            <button type="button" onClick={install} disabled={isPending} className={BUTTON}>
              업데이트
            </button>
          )}
          {status?.enabled && !status.readyVersion && (
            <button
              type="button"
              onClick={() => check.mutate()}
              disabled={check.isPending || status.checking}
              className={BUTTON}
            >
              업데이트 확인
            </button>
          )}
        </div>
      </div>
      {confirmInGame && (
        <p className="flex items-center justify-end gap-2 text-[11px] text-air-muted">
          게임이 끝난 뒤에 업데이트할게요
          <button type="button" onClick={installAnyway} disabled={isPending} className={BUTTON}>
            그래도 지금 업데이트
          </button>
        </p>
      )}
      {failed && (
        <p className="text-right text-[11px] text-air-loss">업데이트를 설치하지 못했어요</p>
      )}
    </div>
  );
}
