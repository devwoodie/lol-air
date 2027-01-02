import type { ReactNode } from "react";

interface ToggleRowProps {
  label: string;
  /** 이름 옆 작은 보조 글자 (예: "3초 뒤") */
  hint?: string;
  description?: string;
  /** 설명 바로 아랫줄에 붙는 상태 안내 (못 바꾸는 까닭, 오류) */
  note?: ReactNode;
  /** 홈처럼 좁은 칸: 위아래 여백을 줄인다 */
  compact?: boolean;
  checked?: boolean;
  /** 기능이 생기기 전까지는 비활성 */
  disabled?: boolean;
  onChange?: (checked: boolean) => void;
}

/** 이름 + 켜고 끄기 스위치 한 줄. 아직 없는 기능은 비활성(흐림)으로 둔다. */
export function ToggleRow({
  label,
  hint,
  description,
  note,
  compact = false,
  checked = false,
  disabled = false,
  onChange,
}: ToggleRowProps) {
  return (
    <div className={`flex items-center justify-between gap-3 ${compact ? "py-1.5" : "py-2"}`}>
      <div className="min-w-0">
        <p className="text-xs text-air-text">
          {label}
          {hint && <span className="ml-1.5 text-[11px] text-air-muted">{hint}</span>}
        </p>
        {description && <p className="mt-0.5 text-[11px] text-air-faint">{description}</p>}
        {note && <div className="mt-0.5 text-[11px] text-air-muted">{note}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          role="switch"
          aria-label={label}
          aria-checked={checked}
          disabled={disabled}
          onClick={() => onChange?.(!checked)}
          className={`relative h-4 w-7 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-air-accent disabled:cursor-not-allowed disabled:opacity-40 ${checked ? "bg-air-accent" : "bg-air-surface-2"}`}
        >
          <span
            aria-hidden="true"
            className={`absolute top-0.5 left-0.5 size-3 rounded-full transition-transform ${checked ? "translate-x-3 bg-air-on-accent" : "bg-air-faint"}`}
          />
        </button>
      </div>
    </div>
  );
}
