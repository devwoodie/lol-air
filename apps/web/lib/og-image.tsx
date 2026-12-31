import { ImageResponse } from "next/og";
import { OG_IMAGE_SVG_DATA_URI } from "./og-image.generated";

export const OG_IMAGE_ALT = "LOL.AIR — 가볍게 켜 두는 롤 보조 프로그램";
export const OG_IMAGE_SIZE = { width: 1200, height: 630 };

/**
 * 링크 미리보기 이미지. 디자인은 scripts/build-logo.mjs 가 만든 SVG 한 장이며,
 * 글자가 이미 path 라서 ImageResponse 에 폰트를 따로 넣지 않는다.
 */
export function renderOgImage() {
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse 는 img 만 지원 */}
      <img
        src={OG_IMAGE_SVG_DATA_URI}
        alt=""
        width={OG_IMAGE_SIZE.width}
        height={OG_IMAGE_SIZE.height}
      />
    </div>,
    OG_IMAGE_SIZE,
  );
}
