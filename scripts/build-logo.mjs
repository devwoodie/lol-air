// LOL.AIR 로고·OG 이미지 생성 스크립트. `pnpm logo` 로 실행한다.
//
// - 글자는 Exo 2 Bold(700)를 opentype.js 로 윤곽선 path 로 바꾼다. 폰트 파일은 node_modules 의
//   @fontsource/exo-2(OFL), pretendard(OFL) 에서 읽고 레포에는 넣지 않는다.
// - 결과물
//   packages/shared/brand/wordmark.svg       색 있는 글자 로고 (LOL 본문색 / .AIR 글래시어)
//   packages/shared/brand/wordmark-mono.svg  단색 글자 로고 (currentColor)
//   packages/shared/brand/lockup.svg         한 줄 바람 아이콘 + 글자 로고 (어두운 바탕용)
//   packages/shared/brand/lockup-light.svg   같은 로크업, 밝은 바탕용 단색(바탕색 #1c1c21) — README 밝은 테마
//   packages/shared/src/brand.generated.ts   위 path 데이터 (앱 Logo 컴포넌트가 사용)
//   apps/web/lib/og-image.generated.ts       OG 이미지 SVG (data URI)
//   docs/brand/og-preview.png                OG 이미지 미리보기 PNG
//   apps/desktop/src-tauri/icons/tray/       Mac 메뉴 막대 템플릿 아이콘(검정 + 투명, 16px·32px)
//   apps/desktop/src-tauri/installer/*.bmp   Windows 설치 창 그림 (installer-art.mjs)
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import opentype from "opentype.js";
import { Resvg } from "@resvg/resvg-js";
import { installerArt } from "./installer-art.mjs";

const require = createRequire(import.meta.url);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const COLOR = {
  text: "#dfe1e8",
  accent: "#b4ecf7",
  muted: "#9e9eb0",
  faint: "#6b6b7d",
  ogTop: "#22222a",
  ogBottom: "#17171b",
};

/** 한 줄 바람 (viewBox 0 0 100 100 기준). 앱 아이콘 원본과 같다. */
const WIND = {
  path: "M20 63 H64 a14 14 0 1 0 -14 -14",
  strokeWidth: 10,
  // 선 두께를 포함한 실제 경계 상자
  box: { x: 15, y: 30, width: 68, height: 38 },
};

const LETTER_SPACING_EM = 0.03;
/** 로크업에서 아이콘 높이 = 글자 높이 × 이 값 */
const LOCKUP_GLYPH_RATIO = 1.05;
/** 로크업에서 아이콘과 글자 사이 = 글자 높이 × 이 값 */
const LOCKUP_GAP_RATIO = 0.35;

const round = (n) => Math.round(n * 100) / 100;

async function loadFont(specifier) {
  const buffer = await readFile(require.resolve(specifier));
  return opentype.parse(
    buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
  );
}

/** 글자마다 path 를 만들고 글자 간격을 더한다. parts 는 [{ key, text }]. */
function layoutWordmark(font, parts) {
  const size = font.unitsPerEm;
  const tracking = LETTER_SPACING_EM * size;
  const glyphs = font.stringToGlyphs(parts.map((p) => p.text).join(""));
  let x = 0;
  let index = 0;
  const paths = {};
  for (const part of parts) {
    const path = new opentype.Path();
    for (let i = 0; i < part.text.length; i += 1, index += 1) {
      const glyph = glyphs[index];
      path.extend(glyph.getPath(x, 0, size));
      const next = glyphs[index + 1];
      const kerning = next ? font.getKerningValue(glyph, next) : 0;
      x += glyph.advanceWidth + kerning + (next ? tracking : 0);
    }
    paths[part.key] = path;
  }
  const boxes = Object.values(paths).map((p) => p.getBoundingBox());
  const box = {
    x1: Math.floor(Math.min(...boxes.map((b) => b.x1))),
    y1: Math.floor(Math.min(...boxes.map((b) => b.y1))),
    x2: Math.ceil(Math.max(...boxes.map((b) => b.x2))),
    y2: Math.ceil(Math.max(...boxes.map((b) => b.y2))),
  };
  // 왼쪽 위를 (0,0) 으로 옮긴다
  const d = {};
  for (const [key, path] of Object.entries(paths)) {
    for (const cmd of path.commands) {
      for (const k of ["x", "y", "x1", "y1", "x2", "y2"]) {
        if (k in cmd) cmd[k] -= k.startsWith("x") ? box.x1 : box.y1;
      }
    }
    d[key] = path.toPathData(1);
  }
  return { width: box.x2 - box.x1, height: box.y2 - box.y1, d };
}

/** 로크업 배치: 아이콘을 글자 높이에 맞춰 키우고 세로 가운데 맞춤. */
function layoutLockup(wordmark) {
  const glyphHeight = wordmark.height * LOCKUP_GLYPH_RATIO;
  const scale = glyphHeight / WIND.box.height;
  const glyphWidth = WIND.box.width * scale;
  const gap = wordmark.height * LOCKUP_GAP_RATIO;
  const height = glyphHeight;
  const wordmarkY = (height - wordmark.height) / 2;
  return {
    width: round(glyphWidth + gap + wordmark.width),
    height: round(height),
    glyphTransform: `scale(${round(scale)}) translate(${-WIND.box.x} ${-WIND.box.y})`,
    wordmarkTransform: `translate(${round(glyphWidth + gap)} ${round(wordmarkY)})`,
  };
}

function windPathElement(color) {
  return `<path d="${WIND.path}" fill="none" stroke="${color}" stroke-width="${WIND.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function wordmarkSvg(wordmark, colors) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wordmark.width} ${wordmark.height}" width="${wordmark.width / 10}" height="${wordmark.height / 10}">
  <title>LOL.AIR</title>
  <path fill="${colors.lol}" d="${wordmark.d.lol}"/>
  <path fill="${colors.air}" d="${wordmark.d.air}"/>
</svg>
`;
}

function lockupGroup(
  wordmark,
  lockup,
  colors = { wind: COLOR.accent, lol: COLOR.text, air: COLOR.accent },
) {
  return `<g transform="${lockup.glyphTransform}">${windPathElement(colors.wind)}</g>
  <g transform="${lockup.wordmarkTransform}">
    <path fill="${colors.lol}" d="${wordmark.d.lol}"/>
    <path fill="${colors.air}" d="${wordmark.d.air}"/>
  </g>`;
}

function lockupSvg(wordmark, lockup, colors) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lockup.width} ${lockup.height}" width="${round(lockup.width / 10)}" height="${round(lockup.height / 10)}">
  <title>LOL.AIR</title>
  ${lockupGroup(wordmark, lockup, colors)}
</svg>
`;
}

/** 밝은 바탕용: 글래시어는 흰 바탕에서 잘 안 보여 앱 바탕색 한 가지로 */
const LIGHT_MONO = { wind: "#1c1c21", lol: "#1c1c21", air: "#1c1c21" };

/** 가운데 정렬한 한 줄 글자를 path 로 */
function centeredText(font, text, size, baseline, centerX) {
  const width = font.getAdvanceWidth(text, size);
  return font.getPath(text, centerX - width / 2, baseline, size).toPathData(2);
}

function ogSvg(wordmark, lockup, fonts) {
  const W = 1200;
  const H = 630;
  const lockupHeight = 120;
  const scale = lockupHeight / lockup.height;
  const lockupWidth = lockup.width * scale;
  const lockupX = (W - lockupWidth) / 2;
  const lockupY = 205;
  const tagline = centeredText(fonts.regular, "가볍게 켜 두는 롤 보조 프로그램", 40, 420, W / 2);
  const url = centeredText(fonts.medium, "lol-air.devwoodie.com", 24, 580, W / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${COLOR.ogTop}"/>
      <stop offset="1" stop-color="${COLOR.ogBottom}"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <g transform="translate(${round(lockupX)} ${lockupY}) scale(${round(scale)})">
  ${lockupGroup(wordmark, lockup)}
  </g>
  <path fill="${COLOR.muted}" d="${tagline}"/>
  <path fill="${COLOR.faint}" d="${url}"/>
</svg>
`;
}

function generatedTs(wordmark, lockup) {
  return `// 이 파일은 scripts/build-logo.mjs 가 만든다. 직접 고치지 말고 \`pnpm logo\` 를 다시 실행한다.

/** 한 줄 바람 path (viewBox 0 0 100 100 기준) */
export const WIND_PATH = ${JSON.stringify(WIND.path)};
export const WIND_STROKE_WIDTH = ${WIND.strokeWidth};

/** Exo 2 Bold, 글자 간격 0.03em 윤곽선. lol = "LOL", air = ".AIR" */
export const WORDMARK = {
  width: ${wordmark.width},
  height: ${wordmark.height},
  lol: ${JSON.stringify(wordmark.d.lol)},
  air: ${JSON.stringify(wordmark.d.air)},
} as const;

/** 한 줄 바람 아이콘 + 글자 로고 배치 */
export const LOCKUP = {
  width: ${lockup.width},
  height: ${lockup.height},
  glyphTransform: ${JSON.stringify(lockup.glyphTransform)},
  wordmarkTransform: ${JSON.stringify(lockup.wordmarkTransform)},
} as const;
`;
}

/**
 * Mac 메뉴 막대 템플릿 이미지: 한 줄 바람만, 검정 선 + 투명 바탕.
 * macOS 가 밝은·어두운 메뉴 막대에 맞춰 색을 바꾼다(iconAsTemplate). 글리프를 정사각형 가운데에.
 */
function traySvg() {
  const { x, y, width, height } = WIND.box;
  const side = Math.max(width, height);
  const left = x - (side - width) / 2;
  const top = y - (side - height) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${left} ${top} ${side} ${side}">
  ${windPathElement("#000000")}
</svg>
`;
}

function trayPng(size) {
  return new Resvg(traySvg(), {
    fitTo: { mode: "width", value: size },
    background: "rgba(0,0,0,0)",
  })
    .render()
    .asPng();
}

function ogTs(svg) {
  const uri = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  return `// 이 파일은 scripts/build-logo.mjs 가 만든다. 직접 고치지 말고 \`pnpm logo\` 를 다시 실행한다.

/** OG 이미지(1200x630) SVG. 글자를 path 로 바꿔 두어 런타임에 폰트가 필요 없다. */
export const OG_IMAGE_SVG_DATA_URI = ${JSON.stringify(uri)};
`;
}

async function write(relativePath, content) {
  const target = join(ROOT, relativePath);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content);
  return relativePath;
}

async function main() {
  const exo = await loadFont("@fontsource/exo-2/files/exo-2-latin-700-normal.woff");
  const fonts = {
    regular: await loadFont("pretendard/dist/public/static/Pretendard-Regular.otf"),
    medium: await loadFont("pretendard/dist/public/static/Pretendard-Medium.otf"),
  };

  const wordmark = layoutWordmark(exo, [
    { key: "lol", text: "LOL" },
    { key: "air", text: ".AIR" },
  ]);
  const lockup = layoutLockup(wordmark);
  const og = ogSvg(wordmark, lockup, fonts);
  const ogPng = new Resvg(og, { fitTo: { mode: "width", value: 1200 } }).render().asPng();

  const installer = installerArt({
    wind: windPathElement(COLOR.accent),
    wordmark: (
      x,
      y,
      width,
    ) => `<g transform="translate(${x} ${y}) scale(${width / wordmark.width})">
    <path fill="${COLOR.text}" d="${wordmark.d.lol}"/>
    <path fill="${COLOR.accent}" d="${wordmark.d.air}"/>
  </g>`,
  });

  const written = await Promise.all([
    write(
      "packages/shared/brand/wordmark.svg",
      wordmarkSvg(wordmark, { lol: COLOR.text, air: COLOR.accent }),
    ),
    write(
      "packages/shared/brand/wordmark-mono.svg",
      wordmarkSvg(wordmark, { lol: "currentColor", air: "currentColor" }),
    ),
    write("packages/shared/brand/lockup.svg", lockupSvg(wordmark, lockup)),
    write("packages/shared/brand/lockup-light.svg", lockupSvg(wordmark, lockup, LIGHT_MONO)),
    write("packages/shared/src/brand.generated.ts", generatedTs(wordmark, lockup)),
    write("apps/web/lib/og-image.generated.ts", ogTs(og)),
    write("docs/brand/og-preview.png", ogPng),
    write("apps/desktop/src-tauri/icons/tray/tray-template.png", trayPng(16)),
    write("apps/desktop/src-tauri/icons/tray/tray-template@2x.png", trayPng(32)),
    write("apps/desktop/src-tauri/installer/sidebar.bmp", installer.sidebar),
    write("apps/desktop/src-tauri/installer/header.bmp", installer.header),
  ]);
  process.stdout.write(`${written.join("\n")}\n`);
}

main().catch((error) => {
  process.stderr.write(
    `로고 생성 실패: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
