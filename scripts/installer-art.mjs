/** Windows 설치 창(NSIS) 그림. `pnpm logo`(build-logo.mjs)가 불러서 BMP 로 저장한다. */

import { Resvg } from "@resvg/resvg-js";

/** NSIS 가 권장하는 크기 */
export const SIDEBAR = { width: 164, height: 314 };
export const HEADER = { width: 150, height: 57 };

const BMP_HEADER_BYTES = 54;
/** 96 DPI 를 미터당 픽셀로 */
const PIXELS_PER_METER = 3780;

/** RGBA 픽셀(위에서 아래로)을 24비트 무압축 BMP 로. 투명도는 버린다(그림에 투명한 곳이 없다). */
export function encodeBmp(rgba, width, height) {
  const stride = Math.ceil((width * 3) / 4) * 4;
  const bmp = Buffer.alloc(BMP_HEADER_BYTES + stride * height);
  bmp.write("BM", 0, "latin1");
  bmp.writeUInt32LE(bmp.length, 2);
  bmp.writeUInt32LE(BMP_HEADER_BYTES, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(width, 18);
  bmp.writeInt32LE(height, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  bmp.writeUInt32LE(stride * height, 34);
  bmp.writeInt32LE(PIXELS_PER_METER, 38);
  bmp.writeInt32LE(PIXELS_PER_METER, 42);
  for (let y = 0; y < height; y += 1) {
    // BMP 는 아래줄부터 담는다
    const row = BMP_HEADER_BYTES + (height - 1 - y) * stride;
    for (let x = 0; x < width; x += 1) {
      const from = (y * width + x) * 4;
      bmp[row + x * 3] = rgba[from + 2];
      bmp[row + x * 3 + 1] = rgba[from + 1];
      bmp[row + x * 3 + 2] = rgba[from];
    }
  }
  return bmp;
}

/** 앱 창과 같은 어두운 바탕 + 오로라(글래시어·푸른빛) 위에 그림을 얹는다 */
function auroraSvg({ width, height }, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <radialGradient id="glacier" cx="0.95" cy="0" r="0.75"><stop offset="0" stop-color="#b4ecf7" stop-opacity="0.5"/><stop offset="1" stop-color="#b4ecf7" stop-opacity="0"/></radialGradient>
    <radialGradient id="blue" cx="0" cy="1" r="0.7"><stop offset="0" stop-color="#7c9cf5" stop-opacity="0.45"/><stop offset="1" stop-color="#7c9cf5" stop-opacity="0"/></radialGradient>
    <linearGradient id="icon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a2a33"/><stop offset="1" stop-color="#16161a"/></linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="#111116"/>
  <rect width="${width}" height="${height}" fill="url(#glacier)"/>
  <rect width="${width}" height="${height}" fill="url(#blue)"/>
  ${body}
</svg>`;
}

function toBmp(size, svg) {
  const image = new Resvg(svg, { fitTo: { mode: "width", value: size.width } }).render();
  return encodeBmp(image.pixels, image.width, image.height);
}

/**
 * 처음·끝 화면 왼쪽 그림과 나머지 화면 위쪽 그림을 만든다.
 * wind 는 100x100 기준 바람 선, wordmark(x, y, width) 는 글자 로고 SVG 조각.
 */
export function installerArt({ wind, wordmark }) {
  const sidebar = `<rect x="50" y="98" width="64" height="64" rx="15" fill="url(#icon)" stroke="#b4ecf7" stroke-opacity="0.25"/>
  <g transform="translate(56 103) scale(0.52)">${wind}</g>
  ${wordmark(37, 180, 90)}`;
  const header = `<g transform="translate(10 12) scale(0.32)">${wind}</g>
  ${wordmark(50, 21, 80)}`;
  return {
    sidebar: toBmp(SIDEBAR, auroraSvg(SIDEBAR, sidebar)),
    header: toBmp(HEADER, auroraSvg(HEADER, header)),
  };
}
