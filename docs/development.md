# 개발 안내

어느 컴퓨터에서든, 사람이든 에이전트(Claude Code 등)든 같은 방식으로 작업하기 위한 문서. 짧은 규칙은 [CLAUDE.md](../CLAUDE.md), 자세한 절차는 여기에 둔다.

## 1. 개발 환경 준비

| 도구       | 버전·방법                                                                                          |
| ---------- | -------------------------------------------------------------------------------------------------- |
| Node.js    | 24 (`.nvmrc`). `nvm install && nvm use`                                                            |
| pnpm       | 루트 `package.json` 의 `packageManager` 버전. `corepack enable` 하면 그 버전을 쓴다                |
| Rust       | stable. [rustup](https://rustup.rs) 으로 설치                                                      |
| Mac        | Xcode Command Line Tools: `xcode-select --install`                                                 |
| Windows    | [Tauri 사전 준비](https://v2.tauri.app/start/prerequisites/) (Microsoft C++ Build Tools, WebView2) |
| GitHub CLI | 출시·CI 확인에 쓴다(`gh`). 선택                                                                    |

```bash
git clone https://github.com/devwoodie/lol-air.git
cd lol-air
nvm use
corepack enable
pnpm install
```

## 2. 실행 명령

| 명령                                        | 하는 일                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `pnpm dev:desktop`                          | 데스크톱 앱(Tauri) 개발 실행. 화면은 Vite `localhost:1420`                                                    |
| `pnpm dev:web`                              | 소개 페이지 + 검색 API. **`http://localhost:3900` 고정**(다른 dev 서버와 겹치지 않게, 쓰고 있으면 실패한다)   |
| `pnpm mock:lcu`                             | 가짜 롤 클라이언트 (아래 [롤 없이 확인하기](#롤-없이-확인하기))                                               |
| `pnpm mock:riot`                            | 가짜 Riot API 서버 `http://127.0.0.1:3901` (아래 [소환사 검색 확인하기](#소환사-검색-확인하기-키-없이))       |
| `pnpm logo`                                 | 로고·OG 이미지·트레이 아이콘 다시 만들기 ([brand.md](brand.md))                                               |
| `pnpm version:bump X.Y.Z`                   | 비상용 수동 버전 올리기. **평소엔 쓰지 않는다**(release-please 가 올린다, [distribution.md](distribution.md)) |
| `node scripts/mock-lcu/fetch-game-data.mjs` | 가짜 롤 클라이언트의 룬·챔피언·아이템 데이터 다시 받기(패치로 바뀌었을 때)                                    |

확인 명령 (커밋 전에 전부 통과해야 한다. CI 도 같은 것을 돌린다)

```bash
pnpm typecheck        # 모든 패키지 tsc --noEmit (web 은 next typegen 먼저)
pnpm lint
pnpm test             # vitest
pnpm test:scripts     # scripts/*.test.mjs
pnpm format:check     # prettier --check
cargo fmt --check --manifest-path apps/desktop/src-tauri/Cargo.toml
cargo clippy --all-targets --manifest-path apps/desktop/src-tauri/Cargo.toml -- -D warnings
cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml
```

`#[ignore]` 가 붙은 Rust 테스트는 가짜 롤 클라이언트나 인터넷이 필요해 기본으로 돌지 않는다. `pnpm mock:lcu` 를 켠 채 `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml -- --ignored` 로 돌린다(수락 테스트는 mock 에서 `r` 로 수락 창을 먼저 연다).

## 3. 비밀값

| 값                        | 어디에                                                                                                                                             | 절대 두지 않는 곳            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Riot API 개발용 키        | `apps/web/.env.local` 의 `RIOT_API_KEY` (`.env.example` 을 복사). [Riot 개발자 포털](https://developer.riotgames.com)에서 받고 **24시간마다 만료** | 코드, Git, 데스크톱 앱, 로그 |
| Riot API 정식 키(승인 후) | Vercel 프로젝트 환경 변수 `RIOT_API_KEY`                                                                                                           | 위와 같음                    |
| 업데이트 서명 비공개 키   | 만든 컴퓨터의 `~/.tauri/lol-air.key`(+ 비밀번호) → GitHub Secrets `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`                | 레포, 채팅·메일, 로그        |
| 업데이트 서명 공개 키     | `apps/desktop/src-tauri/tauri.conf.json` 의 `plugins.updater.pubkey` (공개해도 된다)                                                               | —                            |

- `.env*` 는 `.gitignore` 에 있고 값을 비운 `.env.example` 만 커밋한다.
- **서명 비공개 키는 백업 필수.** 잃어버려 새 키로 바꾸면 이미 설치된 앱은 자동 업데이트를 받지 못한다([distribution.md](distribution.md#자동-업데이트)). 비공개 키 파일과 비밀번호를 안전한 곳 두 군데 이상(비밀번호 관리자 등)에 둔다.
- 새 컴퓨터로 옮길 때: 출시 빌드는 GitHub Actions 가 Secrets 로 하므로 **평소 개발에는 서명 키가 필요 없다.** Secrets 를 다시 넣어야 할 때만 비밀번호 관리자·암호화한 저장 장치 같은 안전한 경로로 옮기고, 채팅·메일·클라우드 공유 폴더·Git 에는 올리지 않는다. Riot 개발용 키는 옮기지 말고 새 컴퓨터에서 다시 받는다.

## 4. 작업 흐름 (사람과 에이전트)

1. 요구를 작은 단위로 나눈다(한 화면·한 기능씩).
2. **테스트를 먼저** 쓰고(실패 확인) 구현한다.
3. [확인 명령](#2-실행-명령)을 전부 통과시킨다.
4. 화면은 **사람이** dev 화면(`pnpm dev:desktop`, `pnpm dev:web`)으로 확인한다. 에이전트는 dev 서버·빌드를 돌리거나 브라우저로 화면을 보지 않고, 바뀐 파일과 볼 곳만 알린다. (`pnpm build`·`next build` 는 dev 서버의 `.next` 를 깨뜨린다)
5. 사람이 지시하면 커밋한다. 커밋과 푸시는 따로 지시하고, 한 번의 지시는 그때까지의 변경에만 적용된다.
6. 푸시 → GitHub Actions 의 CI 결과를 확인한다.

**CI 가 검사하는 범위**: CI 는 main 푸시에서만 돈다(PR 에서는 돌지 않음, Actions 탭에서 수동 실행 가능). 작업은 main 에 바로 커밋·푸시하고, 출시 봇의 "출시 vX.Y.Z" PR 은 버전·노트만 바꾸므로 머지 뒤 main 의 CI 로 확인한다. main 의 CI 에는 타입·린트·테스트·서식·Rust 검사와 함께 **화면 빌드 검사**(데스크톱 화면 `tsc && vite build` 를 배포와 같이 `VITE_SEARCH_ENABLED=false` 로, 소개 페이지 `next build` 를 Riot 키 없이)가 들어 있다. 설치 파일(Tauri 묶음·서명) 빌드 오류는 출시 빌드(드래프트)에서 잡힌다.

### 커밋 규칙

- 한국어, 제목은 `종류: 무엇을` 한 줄. 서명 줄(Co-Authored-By 등)은 넣지 않는다.
- 종류가 출시와 업데이트 노트를 정한다([CLAUDE.md](../CLAUDE.md) 의 출시 규칙):
  - 앱 동작이 바뀌면 `feat`(새 기능) / `fix`(고침, 겉으로 안 보이는 버그·보안 업데이트도) / `perf`(빨라짐) — 출시 PR 과 업데이트 노트에 나온다. 제목은 사용자가 읽는 말로 쓴다.
  - 소개 페이지(apps/web)·문서는 `docs`, CI·출시 설정은 `ci`, 테스트만 `test`, 동작 그대로의 정리 `refactor`, 그 밖 `chore` — 출시·노트에 나오지 않는다.
- 주제별로 나눠 커밋한다(앱 기능과 문서를 한 커밋에 섞지 않는다).

## 5. 출시

자세한 구조는 [distribution.md](distribution.md). 사람이 하는 순서:

1. main 에 `feat`/`fix` 가 쌓이면 봇이 **"출시 vX.Y.Z"** PR 을 열어 둔다. 변경 내역을 확인하고 머지한다.
2. Actions 의 Release Please → Release 가 Windows·Mac 설치 파일을 **드래프트** 릴리스에 올린다. Mac 러너가 오래 기다리거나 취소되면 `gh run rerun <run-id> --failed` 로 실패한 작업만 다시 돌린다.
3. 드래프트를 확인한다: 설치 파일(`.dmg`, `-setup.exe`, 업데이트용 `.app.tar.gz`·서명 파일)과 `latest.json` 의 `platforms` 에 `darwin-*`·`windows-*` 가 둘 다 있는지.
4. **Pre-release 는 체크하지 않고 "Set as the latest release"** 로 공개한다. (`/releases/latest` 는 공개된 최신 릴리스만 가리킨다)
5. 설치해 둔 이전 버전 앱에서 설정 → 정보의 "업데이트 확인"으로 새 버전을 받는지 확인한다.

## 6. 디자인 규칙

- 색·글꼴·로고는 [brand.md](brand.md) 의 토큰만 쓴다. 대표 색은 글래시어 `#b4ecf7`, 의미 있는 곳에만 조금씩.
- 작고 단정하게. 테두리 대신 배경 단계(`air-bg` → `air-panel` → `air-surface` → `air-surface-2`)로 나눈다. 큰 글자를 남발하지 않는다.
- 이모지를 쓰지 않는다. 아이콘은 `lucide-react`.
- 누를 수 있는 것은 모두 손가락 커서(`button` 이나 링크로 만든다).
- 문구는 해요체, 조사는 붙여 쓴다(`dmg를`, `GitHub에`).
- 앱은 960x640 고정 창(늘리거나 줄일 수 없음) 안에 맞춘다. 소개 페이지는 반응형(375·768·1280 폭)이고 가로 스크롤이 생기면 안 된다.
- 승패 색(`air-win`·`air-loss`)과 대표 색을 섞어 쓰지 않는다.

## 7. 확인이 안 된 것

롤 클라이언트(LCU) API 는 공식 문서가 없어서, 실제 클라이언트로 확인하지 못한 엔드포인트·필드는 "확인 필요"로 적어 둔다. 모아 보기:

- LCU 엔드포인트·필드: [architecture.md 의 LCU 연결](architecture.md#lcu-연결-appsdesktopsrc-taurisrclcu) 표, 자동 수락·추천 룬·전적·점멸 위치 단락의 "확인 필요"
- 숨긴 창에서 효과음(Web Audio)이 나는지, Windows 에서 종료 때 업데이트 설치: [architecture.md](architecture.md#3-트레이창-숨김단일-실행-src-taurisrctray)
- Vercel 무료 플랜의 IP 제한, 정식 키의 호출 제한 수치: [riot-policy.md](riot-policy.md)

## 롤 없이 확인하기

롤을 켤 수 없는 PC 에서는 가짜 롤 클라이언트(mock LCU)로 앱 화면을 확인한다.

```bash
pnpm mock:lcu      # 터미널 1: 가짜 롤 클라이언트
pnpm dev:desktop   # 터미널 2: 데스크톱 앱 (2초 안에 연결)
```

mock 은 `127.0.0.1` 빈 포트에 HTTPS·웹소켓 서버를 열고, OS 임시 폴더의 `lol-air-mock/lockfile` 에 접속 정보를 쓴다. 데스크톱 앱은 **디버그 빌드에서만** 이 lockfile 을 기본 경로보다 먼저 본다(릴리스 빌드에는 없음). lockfile 이 한 곳이라 mock 은 한 번에 하나만 띄운다.

에이전트가 확인용 mock 을 띄울 때는 `TMPDIR` 을 분리하고, 띄울 때 기록한 자기 PID 만 끈다(사람이 띄운 mock·lockfile 은 절대 건드리지 않는다).

| 키     | 동작                                                                                                   |
| ------ | ------------------------------------------------------------------------------------------------------ |
| `w`    | 솔랭 승리 (+18 LP, 100 LP 를 넘으면 승급). 게임 중이면 결과만 정하고 `e` 로 끝낼 때 반영               |
| `l`    | 솔랭 패배 (-16 LP, 0 아래면 강등). 게임 중이면 결과만 정하고 `e` 로 끝낼 때 반영                       |
| `q`    | 매칭 시작 / 취소 (찾는 중 시간이 매초 늘고 예상 3:00, `r` 로 잡히면 끝)                                |
| `u`    | 솔랭 언랭크(배치 전) 토글                                                                              |
| `i`    | 프로필 아이콘 바꾸기                                                                                   |
| `r`    | 게임 잡힘 (수락 창 열기, 10초 안에 수락하지 않으면 만료)                                               |
| `x`    | 클라이언트에서 직접 거절한 것처럼 하기                                                                 |
| `c`    | 챔피언 선택 시작 (내 포지션 미드, 챔피언 없음)                                                         |
| `a`    | 칼바람 챔피언 선택 시작 (맵 12, 아리로 바로 정해짐, 포지션 없음)                                       |
| `b`    | 증강 칼바람(무작위 총력전: 아수라장) 챔피언 선택 시작. 큐 2400 이고 나머지는 `a` 와 같음               |
| `h`    | 챔피언을 확정하지 않고 눌러만 두기 (아리 ↔ 신드라)                                                     |
| `p`    | 내 챔피언 확정 (눌러 둔 챔피언, 없으면 아리. 다시 누르면 아리 ↔ 신드라)                                |
| `e`    | 챔피언 선택 끝. 게임 중이면 게임 끝: EndOfGame → 5초 뒤 정한 결과(없으면 승리)로 LP 반영 → 8초 뒤 None |
| `g`    | 게임 시작 (챔피언 선택 중이면 끝내고 게임 중으로)                                                      |
| `m`    | 새 경기 하나 추가 (게임이 끝난 것처럼 알려 앱 전적 목록이 갱신되는지 확인)                             |
| `s`    | 내 스펠 바꾸기 (사람이 클라이언트에서 바꾼 것처럼, 점화·점멸·순간이동… 순서로)                         |
| `f`    | 룬 페이지 칸 가득 토글 (LOL.AIR 페이지가 생기기 전에 켜면 지금 쓰는 페이지에 덮어씀)                   |
| `d`    | 연결 끊기 / 다시 켜기 (서버를 닫고 lockfile 삭제 ↔ 새 포트·토큰으로 다시 열기)                         |
| Ctrl+C | 종료 (lockfile 삭제)                                                                                   |

- 자동 수락: 홈의 빠른 설정에서 자동 수락을 켜고 `r` → 3초 뒤 mock 에 "앱이 수락(POST accept)", 홈 위에 "수락했어요". 끄고 `r` → `x` 로 직접 거절도 볼 수 있다.
- 큐 중 설정 잠금: `q` → 홈 빠른 설정·설정 화면·트레이의 자동 수락·게임 잡힘 알림·룬/스펠 자동 적용이 잠기고 "게임이 시작되면 바꿀 수 있어요". 다시 `q` 로 취소하거나 `c` → `p` → `g` 로 게임을 시작하면 풀린다.
- 확정했을 때만 적용: `c` → `h` 를 여러 번 눌러도 룬·스펠이 그대로이고, `p` 로 확정하면 그때 적용된다.
- 선택 챔피언: `c` → `p` → 메뉴에 아리 얼굴, 선택 챔피언 화면으로 이동. 룬·아이템 탭(추천 아이템은 CommunityDragon 에서 받아 인터넷 필요), 룬/스펠 자동 적용이 켜져 있으면 mock 에 "LOL.AIR 아리 페이지 만듦"과 "스펠 바뀜(앱이): D 순간이동 / F 점멸". 다른 추천을 누르면 같은 페이지를 고치고 사용자 페이지("내 미드 룬", "정글용")는 그대로. `g` 로 게임을 시작하면 룬 카드는 보기 전용.
- 매칭 대기 시간: `q` → 홈 위쪽 "매칭 중 0:01 · 예상 3:00" 이 1초마다 늘고, 트레이 첫 줄은 1분마다 "매칭 중 1분". `q` 로 취소하거나 `r` 로 잡히면 사라진다.
- LP 변화 알림: `c` → `p` → `g`(게임 시작) → `l`(결과 패배로 정함) → `e` → 약 5초 뒤 데스크톱 알림 "솔로 랭크 — −16 LP · 에메랄드 II 38 LP". 홈 랭크 카드도 바뀐다. 설정에서 "LP 변화 알림"을 끄면 알림만 없다.
- 내 챔피언 기록: `c` → `p` → 선택 챔피언 머리글에 "최근 N판 …"(가짜 전적에서 아리 경기만). `a`(칼바람)이면 칼바람 경기만이라 "최근 기록이 없어요"일 수 있다.
- 칼바람: `a` → 선택 챔피언 머리글에 "칼바람 나락" 배지, 추천 룬은 칼바람 순서(마법 → 영감 → 지배), 추천 아이템은 칼바람 묶음. `/lol-gameflow/v1/session` 이 큐 450·맵 12·ARAM 을 준다.
- 증강 칼바람: `b` → 머리글 배지가 "아수라장", 추천은 칼바람과 같고 내 챔피언 기록은 아수라장 경기만. 전적에는 "아수라장"으로 나온다.
- 전적: 메뉴 "전적" 에 가짜 최근 20판(고정 시드). `m` 으로 맨 위에 새 경기.
- 점멸 위치: `c` 직후 스펠은 D 점화 / F 점멸. 설정에서 점멸 위치를 D 로 두고 `p` → mock 에 "스펠 바뀜(앱이): D 점멸 / F 순간이동"(룬/스펠 자동 적용이 꺼져 있으면 D 점멸 / F 점화).

## 소환사 검색 확인하기 (키 없이)

가짜 Riot 서버로 검색 서버(apps/web)와 앱의 검색 화면을 확인한다. 가짜 계정: `바람의검객#KR1`, `테스트계정#KR2`(언랭크), `초보소환사#0915` — 각 25판.

```bash
pnpm mock:riot                                                                 # 터미널 1 (MOCK_RIOT_PORT 로 포트 변경)
RIOT_API_KEY=mock RIOT_API_BASE_OVERRIDE=http://127.0.0.1:3901 pnpm dev:web   # 터미널 2: 검색 서버 3900
pnpm dev:desktop                                                               # 터미널 3: 앱 → 소환사 검색
```

- 가짜 Riot 서버에서 `t` → 다음 요청 하나가 429 → "잠시 후 다시 시도해 주세요". 검색 서버를 끄면 "검색 서버에 연결할 수 없어요".
- 앱은 개발 빌드에서 검색이 켜지고 `http://localhost:3900` 으로 요청한다(`apps/desktop/.env.example`). 배포 앱은 정식 키 승인 전이라 검색이 꺼져 있다.
- 라우트를 가짜 Riot 서버에 붙여 보는 테스트: `pnpm mock:riot` 을 켠 채 `MOCK_RIOT_URL=http://127.0.0.1:3901 pnpm --filter @lol-air/web exec vitest run app/api/mock-riot.integration.test.ts`.
- 진짜 키로 볼 때는 `apps/web/.env.local` 에 `RIOT_API_KEY` 만 넣고 `RIOT_API_BASE_OVERRIDE` 는 비운다.
