import type { ReactNode } from "react";

interface VersionLineProps {
  label: string;
  /** 숫자 앞에 오는 부가 정보(상태 문구·버튼·"최신" 등). 같은 간격으로 왼쪽부터 */
  extras?: ReactNode;
  /** 버전 숫자. 항상 오른쪽 끝 */
  value: ReactNode;
}

/**
 * 설정 → 정보의 버전 줄 공용 배치: 왼쪽 이름 | 오른쪽 [부가 정보 …] [숫자].
 * 숫자는 늘 맨 뒤(같은 글자 크기·색, 자릿수 맞춤). 버튼이 있는 줄과 없는 줄의 높이를 같게 둔다.
 */
export function VersionLine({ label, extras, value }: VersionLineProps) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 py-1.5">
      <span className="text-xs text-air-text">{label}</span>
      <div data-testid="version-line-end" className="flex items-center gap-2">
        {extras}
        <span data-testid="version-value" className="text-xs text-air-muted tabular-nums">
          {value}
        </span>
      </div>
    </div>
  );
}
