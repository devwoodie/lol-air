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

명령이 실패하면 Tauri `invoke` 는 Rust 오류를 항상 `{ kind, message }` 객체로 reject 한다(`src-tauri/src/error_body.rs`). kind 는 화면 분기용(예: `exists`, `pagesFull`), message 는 사람이 읽는 전체 문구다.

Tauri 이벤트·명령

| 이름                               | 종류   | 내용                                                                                                                                                                   |
| ---------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lcu://status`                     | 이벤트 | 상태가 바뀔 때 `"waiting" \| "connected" \| "disconnected"`                                                                                                            |
| `lcu://event`                      | 이벤트 | `{ uri, eventType, data }`. 소환사·랭크·게임 단계(gameflow-phase) URI. 수락 창은 아래 매칭 이벤트로                                                                    |
| `lcu_status`                       | 명령   | 지금 상태                                                                                                                                                              |
| `get_current_summoner`             | 명령   | `{ gameName, tagLine, profileIconId, summonerLevel, puuid }`                                                                                                           |
| `get_ranked_stats`                 | 명령   | `{ solo, flex }` 각 `{ tier, division, leaguePoints, wins, losses }` 또는 null(언랭크는 tier null)                                                                     |
| `matchmaking://ready-check`        | 이벤트 | 수락 창이 바뀔 때 `{ state, playerResponse, autoAcceptAt? }` (autoAcceptAt 은 자동 수락 예정 유닉스 ms)                                                                |
| `settings://changed`               | 이벤트 | 설정이 바뀌면 전체 설정                                                                                                                                                |
| `get_settings` / `update_settings` | 명령   | 설정 조회 / 부분 갱신(`{ autoAccept?: { enabled? }, matchFoundNotify?: { enabled? }, runeAutoApply?: { enabled? }, flashKey?: "keep"\|"D"\|"F" }`, 모르는 필드는 거부) |
| `champselect://changed`            | 이벤트 | 챔피언 선택 상태 `{ active, championId, championName, position, locked, recommendations[], appliedIndex, error }`                                                      |
| `runes://applied`                  | 이벤트 | 룬 적용 결과 `{ pageName, ok, error }`                                                                                                                                 |
| `get_champ_select`                 | 명령   | 지금 챔피언 선택 상태 (위와 같은 모양)                                                                                                                                 |
| `apply_rune_page`                  | 명령   | 추천 `index` 를 "LOL.AIR 챔피언" 페이지에 쓴다                                                                                                                         |
| `get_rune_styles`                  | 명령   | 룬 구조: 스타일별 `{ id, name, iconUrl, slots: [{ kind: keystone\|regular\|statMod, perks }] }` (perkstyles.json 의 slots)                                             |

쓰는 LCU 엔드포인트 (공식 문서가 없어 **실제 클라이언트로 확인 필요**)

| 엔드포인트                                                                          | 쓰는 필드                                                                                                                                                        |
| ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /lol-summoner/v1/current-summoner`                                             | gameName, tagLine, profileIconId, summonerLevel, puuid                                                                                                           |
| `GET /lol-ranked/v1/current-ranked-stats`                                           | queueMap.RANKED_SOLO_5x5 / RANKED_FLEX_SR 의 tier, division, leaguePoints, wins, losses                                                                          |
| `GET /lol-matchmaking/v1/ready-check`                                               | state(InProgress·EveryoneReady·Invalid…), playerResponse(None·Accepted·Declined). 수락 창이 없으면 404                                                           |
| `POST /lol-matchmaking/v1/ready-check/accept`                                       | 매칭 수락 (본문 없음)                                                                                                                                            |
| `GET /lol-gameflow/v1/gameflow-phase`                                               | 게임 단계 문자열. ChampSelect 가 아니면 챔피언 선택 상태를 비운다                                                                                                |
| `/lol-champ-select/v1/session` (웹소켓 Create·Update·Delete)                        | localPlayerCellId, myTeam[].cellId·championId(확정)·championPickIntent·assignedPosition                                                                          |
| `GET /lol-champ-select/v1/current-champion`                                         | 확정 챔피언 id (확정 전 0). 지금은 mock 에만 있고 앱은 세션으로 판단                                                                                             |
| `GET /lol-perks/v1/recommended-pages/champion/{id}/position/{pos}/map/11`           | 추천 최대 3개. perks[].id + primaryPerkStyleId·secondaryPerkStyleId 또는 selectedPerkIds + primaryStyleId·subStyleId 두 모양을 다 받는다. 포지션을 모르면 `none` |
| `GET /lol-game-data/assets/v1/perks.json`·`perkstyles.json`·`champion-summary.json` | 룬·스타일·챔피언 이름(클라이언트 언어)과 iconPath. 한 번 받아 둔다                                                                                               |
| `GET /lol-perks/v1/pages`·`/inventory`                                              | id·name·isEditable·isDeletable / ownedPageCount                                                                                                                  |
| `POST /lol-perks/v1/pages`, `PUT /lol-perks/v1/pages/{id}`                          | `{ name, primaryStyleId, subStyleId, selectedPerkIds(9), current: true }` (PUT 은 id 포함)                                                                       |
| `PUT /lol-perks/v1/currentpage`                                                     | 본문은 페이지 id                                                                                                                                                 |
| 웹소켓 `OnJsonApiEvent` (위 URI)                                                    | 값이 바뀌면 화면이 다시 불러온다                                                                                                                                 |

#### 자동 수락·게임 잡힘 알림 (`src-tauri/src/matchmaking`, `src/settings`)

창이 숨겨져 있어도 동작하도록 Rust 백엔드가 처리한다.

1. 웹소켓 ready-check 이벤트에서 `state == "InProgress"` 이고 `playerResponse == "None"` 이면 "게임 잡힘". 같은 수락 창은 한 번만 처리하고, 수락 창이 끝나면(InProgress 가 아니거나 없어짐) 다음 게임을 다시 받는다.
2. 게임 잡힘 알림이 켜져 있으면 데스크톱 알림 "게임을 찾았어요"(본문: 3초 뒤 자동으로 수락 / 클라이언트에서 수락) + OS 기본 알림음.
3. 자동 수락이 켜져 있으면 3초(고정, `AUTO_ACCEPT_DELAY`) 뒤 ready-check 를 다시 GET 해서 아직 InProgress·None 일 때만 accept POST. 그 사이 사용자가 직접 수락·거절했으면 아무것도 하지 않는다.
4. 화면에는 바뀐 상태만 `matchmaking://ready-check` 로 보낸다(홈 상단 한 줄).

설정은 tauri-plugin-store 의 `settings.json` 하나에 저장하고 Rust 가 주인이다. 기본값: 자동 수락 꺼짐, 게임 잡힘 알림 켜짐. 저장값이 틀리면 기본값을 쓰고, 모르는 필드(예전 `delaySec` 등)는 무시하고 읽는다.
알림·설정 저장은 Rust 에서만 쓰므로 웹뷰 capabilities 에 플러그인 권한을 따로 열지 않았다.

**실제 클라이언트로 확인 필요**: ready-check 필드와 상태 이름, 404 동작, accept 응답 코드, 알림음 이름(macOS `NSUserNotificationDefaultSoundName`, Windows `Default`)과 개발 빌드에서 알림이 뜨는지.

#### 추천 룬·룬 자동 적용 (`src-tauri/src/runes`)

1. 웹소켓 champ-select 세션에서 내 칸(localPlayerCellId)의 챔피언과 포지션을 읽는다. 확정 전에는 pick intent 를 보여 준다.
2. 챔피언·포지션이 바뀔 때만 추천을 다시 받는다(최대 3개). 룬 이름·아이콘은 game-data 에서 한 번 받아 두고, iconPath 는 CommunityDragon 주소로 바꾼다
   (`/lol-game-data/assets/v1/` 뒤를 소문자로 → `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/...`, 실제 주소 200 확인함).
3. 적용: 페이지 목록에서 "LOL.AIR " 로 시작하고 편집 가능한 우리 페이지가 있으면 그것만 PUT, 없으면 빈 칸이 있을 때만 POST, 그다음 현재 페이지로 지정.
   **사용자 페이지는 고치거나 지우지 않는다.** 칸은 지울 수 있는(사용자가 만든) 페이지 수로 센다. 가득 차면 아무것도 보내지 않고 안내한다. 룬이 9개가 아니면 보내지 않는다.
4. 자동 적용(설정 `runeAutoApply`, 기본 켜짐): **챔피언을 확정했을 때만** 추천 1번을 적용한다(pick intent 로는 하지 않음). 이번 챔피언 선택에서 같은 챔피언에는 한 번만, 챔피언을 바꾸면 다시.
5. 세션 Delete 또는 게임 단계가 ChampSelect 가 아니면 상태를 비운다.

페이지 이름은 `LOL.AIR {챔피언}`, 25자를 넘으면 자른다.

**실제 클라이언트로 확인 필요**: 위 엔드포인트·필드 전부, 추천 응답 모양(두 모양 중 무엇인지·파편 포함 여부), 포지션 값(`none`), 페이지 이름 길이 제한, 기본 페이지가 칸을 차지하지 않는지, PUT 으로 고칠 수 있는지.

#### 룬 구조 보기

룬 화면에서 적용된 카드(없으면 맨 앞 카드)의 페이지를 게임처럼 3열로 보여 준다: 주 룬(핵심 줄 + 일반 3줄), 보조 룬(보조 스타일 일반 3줄 중 2개), 파편(3줄). 구조는 `perkstyles.json` 의 `styles[].slots`(type `kKeyStone` / `kMixedRegularSplashable` / `kStatMod`)로 만들고, 파편은 같은 id 가 여러 줄에 있어서 페이지 마지막 3개를 파편 1·2·3줄 순서로 맞춘다. CommunityDragon ko_kr 데이터로 구조를 확인했다(각 스타일 = 핵심 1줄 + 일반 3줄 + 파편 3줄).

#### 점멸 위치 (`src-tauri/src/spells`)

- 설정 `flashKey`: `keep`(그대로, 기본 — 아무것도 안 함) / `D` / `F`. D = spell1, F = spell2.
- 챔피언을 확정했을 때 한 번(챔피언마다), 점멸(id 4)이 반대 칸에 있으면 `PATCH /lol-champ-select/v1/session/my-selection` 으로 두 칸을 바꾼다. 점멸이 없거나 이미 맞으면 보내지 않는다.
- 소환사 주문 아이콘: iconPath `/lol-game-data/assets/DATA/Spells/Icons2D/...` 도 `/lol-game-data/assets/` 뒤를 소문자로 CommunityDragon `.../global/default/data/...` 에 이어 붙인다(실제 주소 200 확인).
- 룬·스펠 프리셋(저장·자동 기억)은 두지 않는다(제품 결정). 룬 자동 적용은 챔피언 확정 때 추천 1번만.

**실제 클라이언트로 확인 필요**: my-selection PATCH 본문·응답, 세션의 spell1Id·spell2Id, 점멸 id 4.

#### 이미지

CommunityDragon 공개 주소(키 필요 없음)를 쓴다. 프로필 아이콘 `rcp-be-lol-game-data/.../v1/profile-icons/{id}.jpg`, 티어 엠블럼 `rcp-fe-lol-shared-components/global/default/{tier}.png`(여백 없는 500x500, 소문자 iron~challenger, 언랭크는 `unranked.png`), 룬 아이콘 `rcp-be-lol-game-data/.../v1/perk-images/...` (모두 실제 주소 200 확인). 예전 `ranked-emblem/emblem-{tier}.png` 는 1280x720 캔버스에 문양이 작게 들어 있어 쓰지 않는다. 못 받으면 회색 자리.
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
