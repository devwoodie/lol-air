# LOL.AIR

> 가볍게 켜 두는 롤 보조 프로그램 (Mac · Windows)

읽기: "롤에어". 맥북 에어처럼 가볍다는 뜻으로 지은 이름입니다.

## 상태

**개발 중** — 아직 설치할 수 있는 버전이 없습니다. 진행 순서는 [로드맵](docs/roadmap.md)을 보세요.

## 주요 기능 (1차)

- 롤 클라이언트 자동 연결, 내 소환사 정보(티어·LP)
- 매칭 자동 수락(기본 꺼 둠), 게임 잡힘 알림
- 챔피언 선택 시 룬 자동 적용, Riot 추천 룬 3개 중 선택(게임과 같은 룬 구조 보기), 점멸 위치(D/F) 맞추기
- 내 최근 20판 전적과 상세
- 소환사 검색 `이름#태그` (Riot 정식 API 키 승인 후 공개, 개발 중엔 가짜 Riot 서버로 확인)
- 트레이 상주, 자동 업데이트, 기능별 켜고 끄기

전체 목록은 [1차 기능](docs/features-v1.md)에 있습니다.

## 문서

| 문서                                 | 내용                             |
| ------------------------------------ | -------------------------------- |
| [overview](docs/overview.md)         | 무엇을, 왜 만드는가              |
| [features-v1](docs/features-v1.md)   | 1차 기능 범위                    |
| [tech-stack](docs/tech-stack.md)     | 기술 선택과 이유                 |
| [architecture](docs/architecture.md) | 구조, 데이터 흐름, 캐시, 키 위치 |
| [riot-policy](docs/riot-policy.md)   | Riot 정책과 제약                 |
| [distribution](docs/distribution.md) | 빌드·배포                        |
| [roadmap](docs/roadmap.md)           | 만드는 순서와 완료 기준          |
| [brand](docs/brand.md)               | 이름, 색, 아이콘, 로고, 글꼴     |

## 레포 구조

```
apps/
  desktop/   Tauri 2 + React 데스크톱 앱
  web/       Next.js 소개 페이지 + 소환사 검색 API (Vercel)
packages/
  shared/    앱과 웹이 함께 쓰는 타입·스키마 (@lol-air/shared)
docs/        기획 문서
```

## 개발 시작

필요한 도구

- Node.js 24 (`.nvmrc`)
- pnpm 10
- Rust (stable) — [Tauri 사전 준비](https://v2.tauri.app/start/prerequisites/) 참고

```bash
pnpm install
pnpm dev:desktop   # 데스크톱 앱
pnpm dev:web       # 소개 페이지·API (http://localhost:3900, 고정 포트)
pnpm typecheck
pnpm lint
pnpm test
```

### 롤 없이 확인하기

롤을 켤 수 없는 PC 에서는 가짜 롤 클라이언트(mock LCU)로 앱 화면을 확인한다.

```bash
pnpm mock:lcu      # 터미널 1: 가짜 롤 클라이언트
pnpm dev:desktop   # 터미널 2: 데스크톱 앱 (2초 안에 연결)
```

mock 은 `127.0.0.1` 빈 포트에 HTTPS·웹소켓 서버를 열고, OS 임시 폴더의 `lol-air-mock/lockfile` 에 접속 정보를 쓴다. 데스크톱 앱은 **디버그 빌드에서만** 이 lockfile 을 기본 경로보다 먼저 본다(릴리스 빌드에는 없음).

| 키  | 동작                                                                                   |
| --- | -------------------------------------------------------------------------------------- |
| `w` | 솔랭 승리 (+18 LP, 100 LP 를 넘으면 승급)                                              |
| `l` | 솔랭 패배 (-16 LP, 0 아래면 강등)                                                      |
| `u` | 솔랭 언랭크(배치 전) 토글                                                              |
| `i` | 프로필 아이콘 바꾸기                                                                   |
| `r` | 게임 잡힘 (수락 창 열기, 10초 안에 수락하지 않으면 만료)                               |
| `x` | 클라이언트에서 직접 거절한 것처럼 하기                                                 |
| `c` | 챔피언 선택 시작 (내 포지션 미드, 챔피언 없음)                                         |
| `p` | 내 챔피언 고정 (아리, 다시 누르면 아리 ↔ 신드라)                                       |
| `e` | 챔피언 선택 끝 (게임 중이면 게임 끝)                                                   |
| `g` | 게임 시작 (챔피언 선택 중이면 끝내고 게임 중으로)                                      |
| `m` | 새 경기 하나 추가 (게임이 끝난 것처럼 알려 앱 전적 목록이 갱신되는지 확인)             |
| `s` | 내 스펠 바꾸기 (사람이 클라이언트에서 바꾼 것처럼, 점화·점멸·순간이동… 순서로)         |
| `f` | 룬 페이지 칸 가득 토글 (LOL.AIR 페이지가 생기기 전에 켜야 "칸 가득" 안내를 볼 수 있음) |
| `d` | 연결 끊기 / 다시 켜기 (서버를 닫고 lockfile 삭제 ↔ 새 포트·토큰으로 다시 열기)         |
| `q` | 종료 (Ctrl+C 도 같음, lockfile 삭제)                                                   |

자동 수락 확인: 앱 홈의 빠른 설정에서 자동 수락을 켜고 mock 에서 `r` 을 누르면, 3초 뒤 mock 에 "앱이 수락(POST accept)" 이 찍히고 홈 상단에 "수락했어요" 가 보인다. 자동 수락을 끄고 `r` → `x` 로 직접 거절도 확인할 수 있다.

선택 챔피언 확인: `c` → `p` 를 누르면 메뉴에 아리 얼굴이 생기고 앱이 선택 챔피언 화면으로 넘어간다. 룬·아이템 탭 왼쪽에 추천 룬 3개, 오른쪽에 게임 속 추천 아이템(CommunityDragon 에서 받음 — 인터넷 필요)이 나오며 룬 자동 적용이 켜져 있으면 mock 에 "LOL.AIR 아리 페이지 만듦" 이 찍힌다. 다른 추천을 누르면 같은 페이지를 고치고, 사용자 페이지 2개("내 미드 룬", "정글용")는 바뀌지 않아야 한다. `g` 로 게임을 시작하면 화면은 아리·같은 탭으로 남고 룬 카드는 보기 전용이 된다. 스킬 탭은 mock 의 아리·신드라 정보로 나온다.

전적 확인: 연결되면 왼쪽 메뉴 "전적" 에 가짜 최근 20판(고정 시드라 매번 같은 경기, 시각만 실행 시점 기준)이 나온다. 한 줄을 누르면 그 아래로 10명 상세가 펼쳐진다. `m` 을 누르면 방금 끝난 경기가 맨 위에 더해진다.

점멸 위치 확인: `c` 로 챔피언 선택을 열면 내 스펠은 D 점화 / F 점멸이다. 설정에서 점멸 위치를 D 로 두고 `p` 를 누르면 mock 에 "스펠 바뀜(앱이): D 점멸 / F 점화" 가 찍히고, 룬 화면 아래 스펠 줄도 바뀐다. 점멸 위치가 "그대로"면 아무것도 하지 않는다.

mock 의 룬·룬 스타일·챔피언·아이템 데이터(`scripts/mock-lcu/data/`)는 CommunityDragon 한국어 데이터에서 필요한 필드만 뽑은 것이다. 패치로 룬이 바뀌면 `node scripts/mock-lcu/fetch-game-data.mjs` 로 다시 만든다(mock 실행 중에는 네트워크를 쓰지 않는다).

mock 은 lockfile 을 OS 임시 폴더 한 곳에 쓰므로 한 번에 하나만 띄운다(둘을 띄우면 나중 것이 앞의 lockfile 을 덮어쓰고, 끌 때 지운다).

Rust TLS 클라이언트로 직접 붙어 보려면 mock 을 켜고 `r` 로 수락 창을 연 채 `cargo test --manifest-path apps/desktop/src-tauri/Cargo.toml -- --ignored`.

### 소환사 검색 확인하기 (키 없이)

가짜 Riot 서버로 검색 서버(apps/web)와 앱의 검색 화면을 확인한다. 가짜 계정: `바람의검객#KR1`, `테스트계정#KR2`(언랭크), `초보소환사#0915` — 각 25판.

```bash
pnpm mock:riot                                                  # 터미널 1: 가짜 Riot 서버 (http://127.0.0.1:3901, MOCK_RIOT_PORT 로 바꿈)
RIOT_API_KEY=mock RIOT_API_BASE_OVERRIDE=http://127.0.0.1:3901 pnpm dev:web   # 터미널 2: 검색 서버 (http://localhost:3900)
pnpm dev:desktop                                                # 터미널 3: 앱 → 소환사 검색 메뉴
```

가짜 Riot 서버에서 `t` 를 누르면 다음 요청 하나가 429(Retry-After 5초)가 되어 "잠시 후 다시 시도해 주세요" 를 볼 수 있다. 검색 서버를 끄면 "검색 서버에 연결할 수 없어요". 앱은 개발 빌드에서 검색이 켜지고 `http://localhost:3900` 으로 요청한다(`apps/desktop/.env.example` 참고). 검색 서버는 다른 dev 서버와 겹치지 않게 3900 고정 포트로 뜨고(가짜 Riot 서버는 3901), 3900 을 이미 다른 프로그램이 쓰고 있으면 next dev 가 실패하니 그 프로그램을 끄거나 `VITE_SEARCH_API_BASE` 와 dev 포트를 같이 바꾼다.

라우트를 가짜 Riot 서버에 실제로 붙여 보는 테스트: `pnpm mock:riot` 을 켠 채 `MOCK_RIOT_URL=http://127.0.0.1:3901 pnpm --filter @lol-air/web exec vitest run app/api/mock-riot.integration.test.ts`.

웹 API 를 개발할 때는 `apps/web/.env.example` 을 `apps/web/.env.local` 로 복사하고 Riot 개발용 키를 넣습니다. 키는 절대 커밋하지 않습니다.

## 고지

LOL.AIR isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

LOL.AIR는 Riot Games의 보증을 받지 않았으며, Riot Games 또는 Riot Games 자산의 제작·관리에 공식적으로 관여하는 누구의 견해나 의견도 반영하지 않습니다. Riot Games 및 관련 모든 자산은 Riot Games, Inc.의 상표 또는 등록 상표입니다.
