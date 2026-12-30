# LOL.AIR

> 리그 오브 레전드만을 위한 가볍고 깔끔한 데스크톱 보조 프로그램 (Mac · Windows)

읽기: "롤에어". 맥북 에어처럼 가볍다는 뜻으로 지은 이름입니다.

## 상태

**개발 중** — 아직 설치할 수 있는 버전이 없습니다. 진행 순서는 [로드맵](docs/roadmap.md)을 보세요.

## 주요 기능 (1차)

- 롤 클라이언트 자동 연결, 내 소환사 정보(티어·LP)
- 매칭 자동 수락(기본 꺼 둠), 게임 잡힘 알림
- 챔피언 선택 시 룬 자동 적용, Riot 추천 룬 3개 중 선택, 내 룬·스펠 프리셋
- 내 최근 20판 전적과 상세
- 소환사 검색 (Riot 정식 API 키 승인 후 공개)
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
pnpm dev:web       # 소개 페이지·API
pnpm typecheck
pnpm lint
pnpm test
```

웹 API 를 개발할 때는 `apps/web/.env.example` 을 `apps/web/.env.local` 로 복사하고 Riot 개발용 키를 넣습니다. 키는 절대 커밋하지 않습니다.

## 고지

LOL.AIR isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

LOL.AIR는 Riot Games의 보증을 받지 않았으며, Riot Games 또는 Riot Games 자산의 제작·관리에 공식적으로 관여하는 누구의 견해나 의견도 반영하지 않습니다. Riot Games 및 관련 모든 자산은 Riot Games, Inc.의 상표 또는 등록 상표입니다.
