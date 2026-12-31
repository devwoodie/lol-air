import { LOCKUP, WIND_PATH, WIND_STROKE_WIDTH, WORDMARK } from "@lol-air/shared";

/** LOL.AIR 로고(한 줄 바람 + Exo 2 글자 윤곽선). 앱 Logo 와 같은 path 데이터 */
export function SiteLogo({ className = "h-5" }: { className?: string }) {
  return (
    <svg
      role="img"
      aria-label="LOL.AIR"
      viewBox={`0 0 ${LOCKUP.width} ${LOCKUP.height}`}
      className={`w-auto shrink-0 ${className}`}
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
