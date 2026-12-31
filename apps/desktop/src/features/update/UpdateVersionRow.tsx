import { CircleAlert, LoaderCircle } from "lucide-react";
import { useCheckUpdate, useInstallUpdate, useUpdateStatus } from "./queries";

const BUTTON =
  "rounded-md px-2 py-0.5 text-[11px] text-air-text hover:bg-air-surface-2 focus-visible:outline-2 focus-visible:outline-air-accent disabled:opacity-60";

/**
 * 설정 → 정보의 "버전" 줄: 지금 버전 + 업데이트 상태와 버튼.
 * 손으로 누른 확인은 결과(최신·새 버전·실패)를 다음 확인 때까지 남긴다.
 * 자동 확인(30초·6시간) 실패는 Rust 가 조용히 넘기므로 여기 실패 문구가 뜨지 않는다.
 */
export function UpdateVersionRow() {
  const { data: status } = useUpdateStatus();
  const check = useCheckUpdate();
  const { install, installAnyway, confirmInGame, failed, isPending } = useInstallUpdate();

  const checking = Boolean(status?.checking) || check.isPending;
  const checkFailed = check.isError && !checking;

  let state = null;
  if (status && !status.enabled) {
    state = <span className="text-[11px] text-air-faint">개발 버전</span>;
  } else if (status?.readyVersion) {
    state = <span className="text-[11px] text-air-accent">새 버전 {status.readyVersion} 있음</span>;
  } else if (checking) {
    state = (
      <span className="flex items-center gap-1 text-[11px] text-air-faint">
        <LoaderCircle className="size-3 animate-spin motion-reduce:animate-none" aria-hidden />
        확인하는 중…
      </span>
    );
  } else if (checkFailed) {
    state = (
      <span className="flex items-center gap-1 text-[11px] text-air-muted">
        <CircleAlert className="size-3 text-air-loss" aria-hidden />
        업데이트를 확인하지 못했어요
      </span>
    );
  } else if (status?.upToDate) {
    state = <span className="text-[11px] text-air-faint">최신 버전이에요</span>;
  }

  return (
    <div className="flex flex-col gap-1 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-air-text">버전</span>
        <div className="flex items-center gap-2">
          {state}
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
              disabled={checking}
              className={BUTTON}
            >
              {checkFailed ? "다시 시도" : "업데이트 확인"}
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
