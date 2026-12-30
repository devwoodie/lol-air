# 구조

## 레포

```
lol-air/
├─ apps/
│  ├─ desktop/          Tauri 2 앱
│  │  ├─ src/           React 화면
│  │  └─ src-tauri/
│  │     └─ src/
│  │        ├─ lcu/       LCU 연결·HTTP·웹소켓
│  │        ├─ live/      Live Client Data API
│  │        └─ commands/  화면에서 부르는 Tauri 명령
│  └─ web/              Next.js (소개 페이지 + /api)
├─ packages/
│  └─ shared/           @lol-air/shared — 공용 타입·zod 스키마
└─ docs/
```

## 데이터 흐름

### 1. 앱 ↔ 롤 클라이언트 (로컬)

```
React 화면 ──invoke/event──▶ Rust ──HTTPS(127.0.0.1, 자체 서명)──▶ LCU
                                  ◀──WebSocket 이벤트──────────────
                                  ──HTTPS 127.0.0.1:2999──────────▶ Live Client Data API
```

- 웹소켓으로 매칭 수락 창·챔피언 선택·게임 상태 이벤트를 받아 화면에 전달한다.
- 자동 수락·룬·스펠 적용도 Rust 가 LCU 에 요청한다.
- 내 전적(최근 20판·상세)은 LCU 로컬 API 로 가져온다. Riot API 키가 필요 없다.

#### LCU 연결 (`apps/desktop/src-tauri/src/lcu`)

| 항목      | 내용                                                                                                                                                     |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 접속 정보 | 1순위 `LeagueClientUx` 프로세스 인자 `--app-port=`·`--remoting-auth-token=` (설치 경로 무관), 2순위 기본 경로 lockfile `이름:pid:port:password:protocol` |
| lockfile  | Mac `/Applications/League of Legends.app/Contents/LoL/lockfile`, Windows `C:\Riot Games\League of Legends\lockfile`                                      |
| 인증      | Basic `riot:{token}`. 자체 서명 인증서 예외는 `127.0.0.1` LCU 클라이언트(HTTP·웹소켓)에만                                                                |
| 감시      | 2초마다 프로세스 확인. 찾으면 소환사 조회로 준비됐는지 확인하고, 실패하면 다음 감시 때 다시 시도                                                         |
| 상태      | `waiting`(처음부터 없음) / `connected` / `disconnected`(연결됐다가 꺼짐)                                                                                 |
| 웹소켓    | `wss://127.0.0.1:{port}` 에 `[5, "OnJsonApiEvent"]` 구독, 끊기면 다음 감시 때 다시 연결                                                                  |

Tauri 이벤트·명령

| 이름                   | 종류   | 내용                                                                                                |
| ---------------------- | ------ | --------------------------------------------------------------------------------------------------- |
| `lcu://status`         | 이벤트 | 상태가 바뀔 때 `"waiting" \| "connected" \| "disconnected"`                                         |
| `lcu://event`          | 이벤트 | `{ uri, eventType, data }`. 1단계는 소환사·랭크 URI 만 전달                                         |
| `lcu_status`           | 명령   | 지금 상태                                                                                           |
| `get_current_summoner` | 명령   | `{ gameName, tagLine, profileIconId, summonerLevel, puuid }`                                        |
| `get_ranked_stats`     | 명령   | `{ solo, flex }` 각 `{ tier, division, leaguePoints, wins, losses }` 또는 null(배치 전은 tier null) |

쓰는 LCU 엔드포인트 (공식 문서가 없어 **실제 클라이언트로 확인 필요**)

| 엔드포인트                                | 쓰는 필드                                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `GET /lol-summoner/v1/current-summoner`   | gameName, tagLine, profileIconId, summonerLevel, puuid                                  |
| `GET /lol-ranked/v1/current-ranked-stats` | queueMap.RANKED_SOLO_5x5 / RANKED_FLEX_SR 의 tier, division, leaguePoints, wins, losses |
| 웹소켓 `OnJsonApiEvent` (위 두 URI)       | 값이 바뀌면 화면이 다시 불러온다                                                        |

#### 이미지

CommunityDragon 공개 주소(키 필요 없음)를 쓴다. 프로필 아이콘 `rcp-be-lol-game-data/.../v1/profile-icons/{id}.jpg`, 티어 엠블럼 `rcp-fe-lol-static-assets/.../ranked-emblem/emblem-{tier}.png` (경로 **확인 필요**). 못 받으면 회색 자리.
지금은 `tauri.conf.json` 의 CSP 가 null 이라 그대로 로드된다. 나중에 CSP 를 켤 때 `img-src` 에 `https://raw.communitydragon.org` 를 허용해야 한다.

### 2. 앱 ↔ Vercel ↔ Riot API (소환사 검색)

```
React 화면 ──HTTPS──▶ lol-air.devwoodie.com/api/... ──HTTPS + 키──▶ Riot API
   │                      (Vercel 함수, CDN 캐시)
   └─ SQLite (PC 캐시)
```

- 앱은 Riot API 를 직접 부르지 않는다. 키가 앱에 들어가면 안 되기 때문이다.
- 다른 사람 검색에만 쓴다. 내 정보는 LCU 로 충분하다.

## 캐시 전략

| 데이터         | 서버(CDN)                | 앱(SQLite)                 |
| -------------- | ------------------------ | -------------------------- |
| 끝난 경기 상세 | 길게 (불변, 10명이 공유) | 영구 저장                  |
| 경기 ID 목록   | 짧게                     | 저장 후 새 ID 만 상세 요청 |
| 계정·소환사    | 짧게                     | 짧게                       |
| 랭크(티어·LP)  | 짧게                     | 짧게                       |

- 처음 10판만 상세를 불러오고 "더 보기"로 나머지.
- Riot 이 429 를 주면 `Retry-After` 만큼 기다린다.
- 서버 DB 는 1차에 두지 않는다. 호출 제한에 걸리면 2차에 검토.

## 키 위치

| 키                            | 위치                                                              | 절대 두지 않는 곳               |
| ----------------------------- | ----------------------------------------------------------------- | ------------------------------- |
| Riot API 키                   | Vercel 환경 변수 `RIOT_API_KEY` (개발 중엔 `apps/web/.env.local`) | 코드, Git, 데스크톱 앱 바이너리 |
| Tauri 업데이트 서명 비공개 키 | GitHub Secrets                                                    | 레포                            |
| LCU 토큰                      | 실행 중 메모리 (lockfile 에서 읽음)                               | 디스크 저장·로그                |

`.env*` 는 `.gitignore` 에 넣고, 값을 비운 `.env.example` 만 커밋한다.
