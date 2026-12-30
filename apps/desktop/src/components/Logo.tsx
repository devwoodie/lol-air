import { LOCKUP, WIND_PATH, WIND_STROKE_WIDTH, WORDMARK } from "@lol-air/shared";

type LogoSize = "sm" | "lg";

/** 로고 높이. 타이틀 바(28px)는 sm(10px), 메인 화면은 lg(24px). */
const HEIGHT_CLASS: Record<LogoSize, string> = {
  sm: "h-2.5",
  lg: "h-6",
};

/**
 * LOL.AIR 로고: 한 줄 바람 아이콘 + Exo 2 글자(윤곽선).
 * 모양은 scripts/build-logo.mjs 가 만든 @lol-air/shared 의 path 데이터를 쓴다.
 */
export function Logo({ size = "sm", className = "" }: { size?: LogoSize; className?: string }) {
  return (
    <svg
      role="img"
      aria-label="LOL.AIR"
      viewBox={`0 0 ${LOCKUP.width} ${LOCKUP.height}`}
      className={`w-auto shrink-0 select-none ${HEIGHT_CLASS[size]} ${className}`}
    >
      <g transform={LOCKUP.glyphTransform}>
        <path
          d={WIND_PATH}
          fill="none"
          strokeWidth={WIND_STROKE_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-air-accent"
        />
      </g>
      <g transform={LOCKUP.wordmarkTransform}>
        <path d={WORDMARK.lol} className="fill-air-text" />
        <path d={WORDMARK.air} className="fill-air-accent" />
      </g>
    </svg>
  );
}
