# 브랜드

## 이름

- 표기: `LOL.AIR` (항상 대문자, 가운데 점 포함). 읽기 "롤에어"
- 룬 페이지 이름: `LOL.AIR 챔피언이름`

## 색

대표 색은 **글래시어** `#b4ecf7`. 앱은 거의 검은 창 바탕에 오로라(`bg-air-aurora`, 글래시어와 푸른빛 `#7c9cf5`)를 깔고, 본문을 모서리가 둥근 반투명 패널(`bg-air-panel/65`)로 띄운다. 타이틀 바·왼쪽 메뉴는 배경 없이 창 바탕이 그대로 보인다. 푸른빛은 오로라에만 쓴다. 홈의 내 소환사 칸 하나만 글래시어를 연하고 투명하게 깔아 뒤의 오로라가 비치는 유리처럼 만든다. 토큰은 `apps/desktop/src/styles.css` 의 `@theme` 에 있다. 소개 페이지(`apps/web/app/globals.css`)는 카드·글자·대표 색·승패 색이 같고, 바탕은 `air-bg` `#1c1c21`·`air-side` `#17171b` 를 쓴다.

| 토큰                       | 값                    | 쓰임                       |
| -------------------------- | --------------------- | -------------------------- |
| `air-bg`                   | `#111116`             | 창 바탕                    |
| `air-panel`                | `#18181d`             | 본문 패널                  |
| `air-surface`              | `#26262e`             | 카드                       |
| `air-surface-2`            | `#31313b`             | 카드 안 칸, 버튼 hover     |
| `air-text`                 | `#dfe1e8`             | 본문 글자 (순백 대신 회색) |
| `air-muted`                | `#9e9eb0`             | 보조 글자                  |
| `air-faint`                | `#6b6b7d`             | 흐린 글자·아이콘           |
| `air-accent`               | `#b4ecf7`             | 대표 색 (글래시어)         |
| `air-on-accent`            | `#0b1a1f`             | 대표 색 위 글자            |
| `air-win` / `air-win-bg`   | `#5c8ef0` / `#28344e` | 승리                       |
| `air-loss` / `air-loss-bg` | `#e8576c` / `#4a2d35` | 패배                       |

## 앱 아이콘 — 한 줄 바람

- 원본: `apps/desktop/src-tauri/icons/source/app-icon.svg` (1024, macOS 아이콘 격자 824 둥근 사각형, 그라데이션 `#2a2a33 → #16161a`, 바람 선 글래시어)
- 재생성: `pnpm --filter @lol-air/desktop tauri icon src-tauri/icons/source/app-icon.svg` 후 생기는 `ios/`·`android/` 는 지운다

## 로고

- 글꼴 **Exo 2**, 굵기 700, 글자 간격 0.03em
- 색: `LOL` 본문색 `#dfe1e8`, `.AIR` 글래시어 `#b4ecf7`. 단색이 필요하면 mono 파일
- 글자는 윤곽선 SVG 로 쓴다 (폰트 설치 없이 어디서나 같은 모양)

| 파일                                      | 내용                                                        |
| ----------------------------------------- | ----------------------------------------------------------- |
| `packages/shared/brand/wordmark.svg`      | 글자 로고, 색 있음                                          |
| `packages/shared/brand/wordmark-mono.svg` | 글자 로고, `currentColor`                                   |
| `packages/shared/brand/lockup.svg`        | 한 줄 바람 아이콘 + 글자 로고                               |
| `packages/shared/brand/lockup-light.svg`  | 같은 로크업, 밝은 바탕용 단색(`#1c1c21`) — README 밝은 테마 |
| `packages/shared/src/brand.generated.ts`  | 앱 `Logo` 컴포넌트가 쓰는 path                              |

Windows 설치 창 그림(`apps/desktop/src-tauri/installer/*.bmp`)도 여기서 만든다. 앱과 같은 바탕·오로라 위에 아이콘과 글자 로고를 얹는다.

재생성: `pnpm logo` (`scripts/build-logo.mjs`). 폰트는 node_modules 의 `@fontsource/exo-2`·`pretendard`(둘 다 OFL)에서 읽고 레포에는 넣지 않는다.

## 화면 글꼴

**Pretendard** (OFL). `pretendard` 패키지의 가변 글꼴 dynamic subset(woff2)을 데스크톱 `main.tsx`, 웹 `app/_components/RootDocument.tsx`(한국어·영어 루트 레이아웃 공용)에서 불러온다.

숫자 강조(홈 상단 "매칭 중" 경과 시간)에만 로고 글꼴 **Exo 2** 700 을 쓴다. 데스크톱 `main.tsx` 에서 `@fontsource/exo-2/latin-700.css`(라틴만, 약 17KB, OFL)를 불러오고 Tailwind 에서는 `font-logo`.

## 파비콘·OG 이미지

| 위치                               | 내용                                              |
| ---------------------------------- | ------------------------------------------------- |
| `apps/web/app/favicon.ico`         | 앱 아이콘 `icon.ico` 복사본                       |
| `apps/web/app/icon.png`            | 512px                                             |
| `apps/web/app/apple-icon.png`      | 180px                                             |
| `apps/desktop/public/favicon.png`  | 32px                                              |
| `apps/web/app/opengraph-image.tsx` | 링크 미리보기 1200x630 (`twitter-image.tsx` 같음) |
| `docs/brand/og-preview.png`        | OG 이미지 미리보기                                |

OG 이미지 디자인은 `pnpm logo` 가 SVG 로 만들어 `apps/web/lib/og-image.generated.ts` 에 넣는다.

![OG 이미지 미리보기](brand/og-preview.png)
