"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

/**
 * 고정 폭(width)으로 그린 그림을 칸 폭에 맞춰 비율 그대로 줄인다(키우지는 않음).
 * 안쪽이 고정 픽셀이라도 칸을 넘치거나 페이지에 가로 스크롤을 만들지 않는다.
 * 첫 그림(서버)에서는 크기를 모르므로 칸 밖은 잘라 둔다(overflow hidden) → 브라우저에서 바로 맞춘다.
 */
export function ScaleToFit({ width, children }: { width: number; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ scale: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const box = outer.current;
    const content = inner.current;
    if (!box || !content) return;
    // ResizeObserver 는 관찰을 시작할 때 한 번 바로 불린다
    const observer = new ResizeObserver(() => {
      const scale = Math.min(1, box.clientWidth / width);
      setFit({ scale, height: content.offsetHeight * scale });
    });
    observer.observe(box);
    observer.observe(content);
    return () => observer.disconnect();
  }, [width]);

  return (
    <div
      ref={outer}
      className="w-full max-w-full overflow-hidden"
      style={fit ? { height: fit.height } : undefined}
    >
      <div
        ref={inner}
        style={{ width, transform: `scale(${fit?.scale ?? 1})`, transformOrigin: "top left" }}
      >
        {children}
      </div>
    </div>
  );
}
