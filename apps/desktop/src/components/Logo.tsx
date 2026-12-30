import { LOCKUP, WIND_PATH, WIND_STROKE_WIDTH, WORDMARK } from "@lol-air/shared";
import type { CSSProperties } from "react";

type LogoSize = "sm" | "lg";

/** 로고 높이. 타이틀 바(28px)는 sm(10px), 메인 화면은 lg(24px). */
const HEIGHT_CLASS: Record<LogoSize, string> = {
  sm: "h-2.5",
  lg: "h-6",
};

/**
 * 글자가 밀려오는 거리(viewBox 단위). 로고 높이의 1/4 → lg(24px)에서 6px.
 * keyframes(styles.css 의 logo-word)가 --logo-shift 를 읽는다.
 */
const WORD_SHIFT_STYLE = { "--logo-shift": `${LOCKUP.height / 4}px` } as CSSProperties;

interface LogoProps {
  size?: LogoSize;
  /** 대기 화면용: 바람을 그리고 글자가 밀려오는 4.5초 반복 애니메이션. 동작 줄이기 설정이면 멈춘다. */
  animated?: boolean;
  className?: string;
}

/**
 * LOL.AIR 로고: 한 줄 바람 아이콘 + Exo 2 글자(윤곽선).
 * 모양은 scripts/build-logo.mjs 가 만든 @lol-air/shared 의 path 데이터를 쓴다.
 */
export function Logo({ size = "sm", animated = false, className = "" }: LogoProps) {
  const windMotion = animated ? "animate-logo-wind motion-reduce:animate-none" : "";
  const wordMotion = animated ? "animate-logo-word motion-reduce:animate-none" : "";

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
          pathLength={1}
          fill="none"
          strokeWidth={WIND_STROKE_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`stroke-air-accent [stroke-dasharray:1_1] ${windMotion}`}
        />
      </g>
      <g transform={LOCKUP.wordmarkTransform}>
        {/* CSS transform 이 transform 속성을 덮어쓰지 않도록 안쪽 g 에 애니메이션을 단다 */}
        <g className={wordMotion} style={animated ? WORD_SHIFT_STYLE : undefined}>
          <path d={WORDMARK.lol} className="fill-air-text" />
          <path d={WORDMARK.air} className="fill-air-accent" />
        </g>
      </g>
    </svg>
  );
}
