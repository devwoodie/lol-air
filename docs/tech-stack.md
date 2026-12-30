# 기술 스택

## 데스크톱

| 선택                                  | 이유                                                                                                         |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Tauri 2**                           | OS 내장 웹뷰를 써서 설치 파일이 10MB 안팎. Electron 은 크롬을 통째로 넣어 무겁고, Swift 는 Mac 전용이라 제외 |
| React + TypeScript + Vite             | 익숙하고 생태계가 크다                                                                                       |
| Tailwind CSS v4 (`@tailwindcss/vite`) | 설정 없이 빠르게 화면 작업                                                                                   |
| lucide-react                          | 아이콘. 화면에 이모지는 쓰지 않는다                                                                          |
| Zustand                               | 앱 상태(연결 상태, 설정). 가볍다                                                                             |
| TanStack Query                        | 서버·LCU 데이터 요청과 캐시                                                                                  |
| zod                                   | LCU·서버 응답 검증 (응답 형태가 바뀌어도 앱이 죽지 않게)                                                     |

### Rust 층 (얇게)

브라우저(웹뷰) 쪽은 CORS 와 LCU 자체 서명 인증서 때문에 LCU 를 직접 부를 수 없다. 그래서 로컬 통신은 Rust 가 맡고, 화면은 Tauri 명령·이벤트로 받는다.

| 맡는 일       | 방법                                                            |
| ------------- | --------------------------------------------------------------- |
| LCU 연결 정보 | lockfile 또는 `LeagueClientUx` 프로세스 인자에서 포트·토큰 읽기 |
| LCU HTTP      | reqwest. 자체 서명 인증서 예외는 `127.0.0.1` 에만               |
| LCU 이벤트    | tokio-tungstenite 로 LCU 웹소켓 구독                            |
| 게임 중 정보  | Live Client Data API (`https://127.0.0.1:2999`)                 |

### Tauri 플러그인

| 플러그인           | 용도                            |
| ------------------ | ------------------------------- |
| 트레이 (기본 기능) | 메뉴 막대·트레이 상주           |
| notification       | 게임 잡힘 알림                  |
| updater            | 자동 업데이트                   |
| autostart          | 로그인 시 자동 실행             |
| store              | 설정 저장                       |
| single-instance    | 앱 중복 실행 방지               |
| sql (SQLite)       | 받은 경기 PC 캐시. 서버 DB 아님 |

## 웹

| 선택                               | 이유                                                            |
| ---------------------------------- | --------------------------------------------------------------- |
| **Next.js (Vercel)**               | 소개 페이지와 Riot 중계 API(Route Handler)를 한 곳에. 무료 플랜 |
| CDN 캐시 `Cache-Control: s-maxage` | 끝난 경기는 길게, 랭크·계정은 짧게. Riot 호출 수를 줄인다       |
| Riot 429 + `Retry-After` 준수      | 호출 제한 대응                                                  |
| IP 별 호출 제한                    | Vercel 무료 플랜에서 가능한지 **확인 필요**                     |

## 이미지

Data Dragon(챔피언·아이템·룬 아이콘), CommunityDragon(Data Dragon 에 없는 리소스).

## 레포

pnpm 워크스페이스 모노레포: `apps/desktop`, `apps/web`, `packages/shared`. 앱과 웹이 같은 타입·스키마를 쓰게 하려고 한 레포에 둔다.

## 품질

| 영역         | 도구                                                             |
| ------------ | ---------------------------------------------------------------- |
| 정적 검사    | ESLint, Prettier, clippy, rustfmt                                |
| 테스트       | Vitest + Testing Library, cargo test                             |
| 웹 E2E       | Playwright                                                       |
| 데스크톱 E2E | Tauri WebDriver 는 macOS 미지원 → LCU 를 가짜 서버로 띄워 테스트 |
