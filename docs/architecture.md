# 구조

## 레포

```
lol-air/
├─ apps/
│  ├─ desktop/            Tauri 2 앱
│  │  ├─ src/             React 화면 (features/: home·search·champion·matches·settings·update·navigation …)
│  │  └─ src-tauri/src/
│  │     ├─ lcu/          LCU 연결·HTTP·웹소켓
│  │     ├─ matchmaking/  수락 창·자동 수락·게임 잡힘 알림
│  │     ├─ runes/        추천 룬·룬 자동 적용·룬 구조
│  │     ├─ spells/       추천 스펠·점멸 위치
│  │     ├─ champion/     선택 챔피언(챔피언 정보·추천 아이템)
│  │     ├─ matches/      내 전적
│  │     ├─ search/       소환사 검색(검색 서버 요청·SQLite 캐시)
│  │     ├─ tray/         트레이·창 숨김
│  │     ├─ updater/      자동 업데이트
│  │     ├─ autostart.rs  로그인 시 자동 실행
│  │     ├─ settings/     설정 저장(settings.json)
│  │     ├─ live/         Live Client Data API (자리만)
│  │     └─ commands/     화면에서 부르는 Tauri 명령
│  └─ web/                Next.js (소개 페이지 + /api 검색 서버), Vercel
├─ packages/
│  └─ shared/             @lol-air/shared — 공용 타입·zod 스키마·브랜드 path
├─ scripts/               mock-lcu(가짜 롤 클라이언트), mock-riot(가짜 Riot 서버), build-logo, bump-version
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

| 이름                               | 종류   | 내용                                                                                                                                                                                                                                                          |
| ---------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lcu://status`                     | 이벤트 | 상태가 바뀔 때 `"waiting" \| "connected" \| "disconnected"`                                                                                                                                                                                                   |
| `lcu://event`                      | 이벤트 | `{ uri, eventType, data }`. 소환사·랭크·게임 단계(gameflow-phase) URI. 수락 창은 아래 매칭 이벤트로                                                                                                                                                           |
| `lcu_status`                       | 명령   | 지금 상태                                                                                                                                                                                                                                                     |
| `get_current_summoner`             | 명령   | `{ gameName, tagLine, profileIconId, summonerLevel, puuid }`                                                                                                                                                                                                  |
| `get_ranked_stats`                 | 명령   | `{ solo, flex }` 각 `{ tier, division, leaguePoints, wins, losses }` 또는 null(언랭크는 tier null)                                                                                                                                                            |
| `matchmaking://search`             | 이벤트 | 매칭 찾는 중이면 `{ startedAt, estimatedSec }`(유닉스 ms·초), 아니면 `null`. 매초 오는 LCU 이벤트 중 시작·끝·예상 변화만 보낸다. 처음 값은 `get_queue_search`                                                                                                 |
| `get_champion_record`              | 명령   | `{ championId, map }` → `{ games, wins, losses, kda }`. 선택 챔피언 머리글의 내 기록                                                                                                                                                                          |
| `matchmaking://ready-check`        | 이벤트 | 수락 창이 바뀔 때 `{ state, playerResponse, autoAcceptAt? }` (autoAcceptAt 은 자동 수락 예정 유닉스 ms)                                                                                                                                                       |
| `settings://changed`               | 이벤트 | 설정이 바뀌면 전체 설정                                                                                                                                                                                                                                       |
| `settings://lock`                  | 이벤트 | 큐를 돌리는 중이라 자동 수락·게임 잡힘 알림·룬/스펠 자동 적용을 못 바꾸면 `true`. 처음 값은 `get_settings_lock`                                                                                                                                               |
| `get_settings` / `update_settings` | 명령   | 설정 조회 / 부분 갱신(`{ autoAccept?: { enabled? }, matchFoundNotify?: { enabled? }, matchFoundSound?: "chime"\|"bell"\|"marimba"\|"alarm", runeAutoApply?: { enabled? }, flashKey?: "keep"\|"D"\|"F" }`, 모르는 필드는 거부)                                 |
| `champselect://changed`            | 이벤트 | 챔피언 선택 상태 `{ active, championId, championName, position, locked, recommendations[], appliedIndex, error }`                                                                                                                                             |
| `runes://applied`                  | 이벤트 | 룬 적용 결과 `{ pageName, ok, error }`                                                                                                                                                                                                                        |
| `get_champ_select`                 | 명령   | 지금 챔피언 선택 상태 (위와 같은 모양)                                                                                                                                                                                                                        |
| `apply_rune_page`                  | 명령   | 추천 `index` 를 "LOL.AIR 챔피언" 페이지에 쓴다                                                                                                                                                                                                                |
| `get_rune_styles`                  | 명령   | 룬 구조: 스타일별 `{ id, name, iconUrl, slots: [{ kind: keystone\|regular\|statMod, perks }] }` (perkstyles.json 의 slots)                                                                                                                                    |
| `get_game_version`                 | 명령   | 롤 패치 `{ version: "16.24", latest }` — 연결돼 있으면 클라이언트 버전, 아니면 Data Dragon 최신(`latest: true`), 둘 다 안 되면 null                                                                                                                           |
| `get_champion_details`             | 명령   | `championId` → 이름·칭호·얼굴·스킬(P·Q·W·E·R, 설명은 태그를 걷어 낸 텍스트)                                                                                                                                                                                   |
| `get_item_build`                   | 명령   | `championId`, `position` → Riot 게임 속 추천 아이템 `{ starting: [[{ item, count }]], stages: [[item]] }`                                                                                                                                                     |
| `get_recent_matches`               | 명령   | 내 최근 20판(최근 것 먼저) `[{ gameId, createdAt, durationSec, queueId, queueName, result: win\|loss\|remake, championId, championName, championLevel, spells, keystone, subStyle, kills, deaths, assists, kda, cs, csPerMinute, items(7칸, 빈 칸 null) }]`   |
| `get_match_detail`                 | 명령   | `gameId` → `{ gameId, durationSec, queueName, maxDamage, teams: [{ teamId, result, players: [{ name, tag, me, championId, championName, championLevel, kills, deaths, assists, kda, damage, gold, cs, visionScore, items }] }] }` (우리 팀 먼저, 경기별 캐시) |
| `matches://changed`                | 이벤트 | 게임이 끝났을 수 있음 → 전적 목록 다시 불러오기 (gameflow 가 EndOfGame 이 되거나 게임 끝 단계에서 None 으로, 또는 `/lol-match-history/` 이벤트)                                                                                                               |

쓰는 LCU 엔드포인트 (공식 문서가 없어 **실제 클라이언트로 확인 필요**)

| 엔드포인트                                                                               | 쓰는 필드                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /lol-summoner/v1/current-summoner`                                                  | gameName, tagLine, profileIconId, summonerLevel, puuid                                                                                                                                                                                              |
| `GET /lol-ranked/v1/current-ranked-stats`                                                | queueMap.RANKED_SOLO_5x5 / RANKED_FLEX_SR 의 tier, division, leaguePoints, wins, losses                                                                                                                                                             |
| `GET /lol-matchmaking/v1/search` (웹소켓 이벤트)                                         | searchState(Searching 일 때만), timeInQueue(초), estimatedQueueTime(초). 지우기 이벤트·다른 상태는 찾는 중 아님. **확인 필요**                                                                                                                      |
| `GET /lol-matchmaking/v1/ready-check`                                                    | state(InProgress·EveryoneReady·Invalid…), playerResponse(None·Accepted·Declined). 수락 창이 없으면 404                                                                                                                                              |
| `POST /lol-matchmaking/v1/ready-check/accept`                                            | 매칭 수락 (본문 없음)                                                                                                                                                                                                                               |
| `GET /lol-gameflow/v1/gameflow-phase`                                                    | 게임 단계 문자열. ChampSelect 가 아니면 챔피언 선택 상태를 비운다                                                                                                                                                                                   |
| `GET /lol-gameflow/v1/session`                                                           | 챔피언 선택마다 한 번. `gameData.queue.mapId`·`gameMode`, `map.id`·`gameMode` 중 하나라도 12·ARAM 이면 칼바람, 큐 번호가 아수라장(2400 등)이거나 모드가 KIWI 면 아수라장(**확인 필요**, 모양이 달라도 협곡으로 둠). 추천 룬·아이템·머리글 배지에 씀 |
| `/lol-champ-select/v1/session` (웹소켓 Create·Update·Delete)                             | localPlayerCellId, myTeam[].cellId·championId(확정)·championPickIntent·assignedPosition                                                                                                                                                             |
| `GET /lol-champ-select/v1/current-champion`                                              | 확정 챔피언 id (확정 전 0). 지금은 mock 에만 있고 앱은 세션으로 판단                                                                                                                                                                                |
| `GET /lol-perks/v1/recommended-pages/champion/{id}/position/{pos}/map/{11\|12}`          | 추천 최대 3개. perks[].id + primaryPerkStyleId·secondaryPerkStyleId 또는 selectedPerkIds + primaryStyleId·subStyleId 두 모양을 다 받는다. 협곡 11, 칼바람 12. 포지션을 모르거나 칼바람이면 `none`                                                   |
| `GET /lol-game-data/assets/v1/perks.json`·`perkstyles.json`·`champion-summary.json`      | 룬·스타일·챔피언 이름(클라이언트 언어)과 iconPath. 한 번 받아 둔다                                                                                                                                                                                  |
| `GET /lol-perks/v1/pages`·`/inventory`                                                   | id·name·isEditable·isDeletable·current / ownedPageCount                                                                                                                                                                                             |
| `POST /lol-perks/v1/pages`, `PUT /lol-perks/v1/pages/{id}`                               | `{ name, primaryStyleId, subStyleId, selectedPerkIds(9), current: true }` (PUT 은 id 포함)                                                                                                                                                          |
| `PUT /lol-perks/v1/currentpage`                                                          | 본문은 페이지 id                                                                                                                                                                                                                                    |
| `GET /lol-patch/v1/game-version`                                                         | 클라이언트 버전 문자열("16.24.735.1234" 모양, 확인 필요) → 앞 두 자리                                                                                                                                                                               |
| `GET /lol-game-data/assets/v1/champions/{id}.json`                                       | name·title·alias·squarePortraitPath·passive·spells[] (spellKey·name·description·abilityIconPath)                                                                                                                                                    |
| `GET /lol-game-data/assets/v1/items.json`                                                | 아이템 id·name·iconPath (클라이언트 언어)                                                                                                                                                                                                           |
| `…/current-summoner/matches?begIndex=0&endIndex=49`                                      | 내 챔피언 기록용으로 넓게(최근 50판). 실제로 50판까지 주는지 확인 필요                                                                                                                                                                              |
| `GET /lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=19` | `games.games[]`: gameId·gameCreation(ms)·gameDuration(초)·queueId·participants[]·participantIdentities[]. 참가자는 나 하나만 온다고 알려짐 — puuid 로 내 칸을 찾고 없으면 첫 참가자                                                                 |
| `GET /lol-match-history/v1/games/{gameId}`                                               | 10명 participants(teamId·championId·spell1Id/2Id·stats) + participantIdentities(player.gameName·tagLine 또는 예전 summonerName, puuid) + teams[{ teamId, win: "Win"\|"Fail" 또는 bool }]                                                            |
| 웹소켓 `OnJsonApiEvent` (위 URI)                                                         | 값이 바뀌면 화면이 다시 불러온다                                                                                                                                                                                                                    |

#### 자동 수락·게임 잡힘 알림 (`src-tauri/src/matchmaking`, `src/settings`)

창이 숨겨져 있어도 동작하도록 Rust 백엔드가 처리한다.

1. 웹소켓 ready-check 이벤트에서 `state == "InProgress"` 이고 `playerResponse == "None"` 이면 "게임 잡힘". 같은 수락 창은 한 번만 처리하고, 수락 창이 끝나면(InProgress 가 아니거나 없어짐) 다음 게임을 다시 받는다.
2. 게임 잡힘 알림이 켜져 있으면 데스크톱 알림 "게임을 찾았어요"(본문: 3초 뒤 자동으로 수락 / 클라이언트에서 수락) + OS 기본 알림음.
3. 자동 수락이 켜져 있으면 3초(고정, `AUTO_ACCEPT_DELAY`) 뒤 ready-check 를 다시 GET 해서 아직 InProgress·None 일 때만 accept POST. 그 사이 사용자가 직접 수락·거절했으면 아무것도 하지 않는다.
4. 화면에는 바뀐 상태만 `matchmaking://ready-check` 로 보낸다(홈 상단 한 줄).
5. 매칭 대기 시간: `/lol-matchmaking/v1/search` 이벤트로 찾기 시작 시각을 계산해 화면은 1초마다 세고, 트레이 첫 줄·툴팁은 분이 바뀔 때만 고친다("매칭 중 2분"). 롤 연결이 끊기면 지운다.
6. LP 변화 알림: 챔피언 선택·게임 시작 때 `/lol-gameflow/v1/session` 의 큐(420 솔로·440 자유, 랭크가 아니면 건너뜀, 모르면 둘 다)와 `/lol-ranked/v1/current-ranked-stats` 를 저장하고, EndOfGame·PreEndOfGame·WaitingForStats 뒤 3·5·7·10·15·20초(합 60초) 간격으로 다시 받아 값이 바뀌면 한 번 알린다(배치 중·변화 없음은 생략). 홈 랭크 카드는 기존 `lcu://event` 랭크 이벤트로 갱신된다.
7. 효과음: 화면이 `matchmaking://ready-check` 의 "찾음"을 받으면 Web Audio 로 합성한 효과음을 한 번 낸다. 설정 `matchFoundSound` 로 차임(기본)·종·마림바·알람 중 고르고, "들어 보기"를 누르면 고른 소리를 들려준다(같은 수락 창에서는 한 번, "게임 잡힘 알림" 이 켜져 있을 때만). 파일이 없고, 웹뷰 자동재생 정책 때문에 앱 첫 클릭 때 AudioContext 를 깨워 둔다. 창이 숨겨진 상태에서도 재생되는지는 확인 필요. OS 알림음이 안 나는 경우(개발 빌드·알림 권한 꺼짐·집중 모드)에도 소리가 나게 하려는 것.

설정은 tauri-plugin-store 의 `settings.json` 하나에 저장하고 Rust 가 주인이다. 기본값: 자동 수락 꺼짐, 게임 잡힘 알림 켜짐. 저장값이 틀리면 기본값을 쓰고, 모르는 필드(예전 `delaySec` 등)는 무시하고 읽는다.
**큐 중 잠금**(`settings/lock.rs`): 게임 단계가 Matchmaking·ReadyCheck·ChampSelect 인 동안 자동 수락·게임 잡힘 알림·룬/스펠 자동 적용을 화면과 트레이에서 바꿀 수 없다. 게임이 시작되거나 큐·챔피언 선택이 취소되거나 롤 연결이 끊기면 풀린다. 막 연결됐을 때는 지금 단계를 한 번 읽는다.

알림·설정 저장은 Rust 에서만 쓰므로 웹뷰 capabilities 에 플러그인 권한을 따로 열지 않았다.

**실제 클라이언트로 확인 필요**: ready-check 필드와 상태 이름, 404 동작, accept 응답 코드, 알림음 이름(macOS `NSUserNotificationDefaultSoundName`, Windows `Default`)과 개발 빌드에서 알림이 뜨는지.

#### 추천 룬·룬/스펠 자동 적용 (`src-tauri/src/runes`)

1. 웹소켓 champ-select 세션에서 내 칸(localPlayerCellId)의 챔피언과 포지션을 읽는다. 확정 전에는 pick intent 를 보여 준다.
2. 챔피언·포지션이 바뀔 때만 추천을 다시 받는다(최대 3개). 룬 이름·아이콘은 game-data 에서 한 번 받아 두고, iconPath 는 CommunityDragon 주소로 바꾼다
   (`/lol-game-data/assets/v1/` 뒤를 소문자로 → `https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/...`, 실제 주소 200 확인함).
3. 적용: 페이지 목록에서 "LOL.AIR " 로 시작하고 편집 가능한 우리 페이지가 있으면 그것만 PUT, 없으면 빈 칸에 POST, 칸이 가득 찼으면 사용자 페이지 하나에 PUT, 그다음 현재 페이지로 지정.
   **우리 페이지나 빈 칸이 있으면 사용자 페이지는 건드리지 않는다.** 칸은 지울 수 있는(사용자가 만든) 페이지 수로 센다. 가득 찼거나 클라이언트가 만들기를 거절하면(4xx) 지금 쓰는 페이지(기본 제공 페이지를 쓰는 중이면 마지막 사용자 페이지)에 이름까지 덮어쓴다. 그 뒤로는 그 페이지가 우리 페이지라 다른 사용자 페이지는 그대로다. 덮어쓸 페이지도 없으면 아무것도 보내지 않고 안내한다. 룬이 9개가 아니면 보내지 않는다.
4. 자동 적용(설정 `runeAutoApply`, 기본 켜짐): **챔피언을 확정했을 때만** 추천 1번의 룬과 스펠을 적용한다(pick intent 나 눌러만 둔 상태로는 하지 않음). 확정은 세션 `actions` 에서 내 `pick` 차례의 `completed` 로 보고, 내 픽 차례가 없으면(칼바람) 챔피언이 정해진 것을 확정으로 본다(필드는 확인 필요). 이번 챔피언 선택에서 같은 챔피언에는 한 번만, 챔피언을 바꾸면 다시.
   추천을 받다가 오류가 나면 1·2·4·8초 간격으로 네 번까지 다시 받고, 그동안 자동 적용을 미뤘다가 받으면 적용한다. 챔피언이 바뀌면 그만둔다(빈 목록은 오류가 아니라 다시 받지 않는다).
5. 세션 Delete 또는 게임 단계가 ChampSelect 가 아니면 상태를 비운다.

페이지 이름은 `LOL.AIR {챔피언}`, 25자를 넘으면 자른다.

**실제 클라이언트로 확인 필요**: 위 엔드포인트·필드 전부, 추천 응답 모양(두 모양 중 무엇인지·파편 포함 여부), 포지션 값(`none`), 페이지 이름 길이 제한, 기본 페이지가 칸을 차지하지 않는지, PUT 으로 고칠 수 있는지.

#### 룬 구조 보기

룬 화면에서 적용된 카드(없으면 맨 앞 카드)의 페이지를 게임처럼 3열로 보여 준다: 주 룬(핵심 줄 + 일반 3줄), 보조 룬(보조 스타일 일반 3줄 중 2개), 파편(3줄). 구조는 `perkstyles.json` 의 `styles[].slots`(type `kKeyStone` / `kMixedRegularSplashable` / `kStatMod`)로 만들고, 파편은 같은 id 가 여러 줄에 있어서 페이지 마지막 3개를 파편 1·2·3줄 순서로 맞춘다. CommunityDragon ko_kr 데이터로 구조를 확인했다(각 스타일 = 핵심 1줄 + 일반 3줄 + 파편 3줄).

#### 선택 챔피언 화면 (`src-tauri/src/champion`, `src/features/champion`)

- 메뉴: 연결 전 숨김, 연결됐지만 아직 안 골랐으면 비활성, 고르면(확정 또는 고르려는 챔피언) 그 챔피언 얼굴·이름. 챔피언 선택마다 챔피언을 처음 고를 때 한 번 이 화면으로 옮긴다.
- 챔피언 선택이 끝나도(게임 중·게임 끝) 마지막 챔피언으로 남는다(화면 쪽 저장소). 다음 선택에서 새 챔피언을 고르면 바뀌고, 롤 연결이 끊기면 비운다. 끝난 뒤 룬 카드는 보기 전용이다.
- 탭: 룬·아이템(기본) / 스킬. 룬·아이템은 960x640 창에서 스크롤 없이 두 열 — 왼쪽 룬(추천 카드는 핵심 룬만, 구조·스펠), 오른쪽 아이템(시작 아이템·추천 순서 세로 목록, 넘치면 이 열만 스크롤). 게임이 시작돼도 같은 탭.
- 스킬 설명의 게임 태그(`<br>`, `<magicDamage>` 등)는 Rust 에서 걷어 내 텍스트로 넘기고, 화면은 HTML 로 넣지 않는다.

**추천 아이템 출처와 위험**: Riot 게임 속 추천 아이템(상점 "추천")은 공식 API 가 없어 CommunityDragon 의 게임 파일 `https://raw.communitydragon.org/latest/game/data/characters/{alias}/{alias}.bin.json` 에서 `ItemRecommendationOverrideSet` → `mOverrides[]` 중 협곡은 `mMapID 11 · CLASSIC`(내 포지션 `mPosition` 이 있으면 그것, 없으면 포지션 없는 것), 칼바람은 `mMapID 12 · ARAM`(포지션 없음)을 읽는다. 해시 모드 이름이나 `mForceOverride` 가 붙은 특수 모드 묶음은 고르지 않는다. `StartingItemBundles` 가 시작 아이템, `mRecItemRanges` 가 추천 순서. CommunityDragon 은 비공식이라 패치 때 경로·구조가 바뀔 수 있다. 대응: 관대하게 읽고 못 읽으면 "추천 아이템을 불러오지 못했어요", 읽었지만 그 맵 추천이 없으면 "추천 아이템이 없어요" 빈 상태, 챔피언·맵·포지션별로 앱 실행 중 캐시, 실제 아리 데이터 일부를 테스트 픽스처로 두어 구조 변화를 테스트로 잡는다.

#### 내 전적 (`src-tauri/src/matches`, `src/features/matches`)

- LCU 만 쓴다(Riot API 키 없음). 응답은 관대하게 읽는다: 필드가 없으면 기본값, 목록은 `{ games: { games } }`·`{ games }`·배열 모두 받는다. 실제 응답 모양·필드는 **확인 필요**.
- stats 에서 쓰는 것: win, kills·deaths·assists, totalMinionsKilled + neutralMinionsKilled(CS), item0~6, perk0(핵심 룬)·perkSubStyle, champLevel, totalDamageDealtToChampions, goldEarned, visionScore, gameEndedInEarlySurrender.
- 다시하기: gameEndedInEarlySurrender 이거나 4분보다 짧게 끝난 경기. 승패·승률·챔피언 판수에서 뺀다.
- KDA 비율은 (킬+어시)/데스, 데스 0 이면 "Perfect". 분당 CS 는 소수 첫째 자리.
- 큐 이름: 420 솔로 랭크, 440 자유 랭크, 400 일반(드래프트), 430 일반(블라인드), 480·490 빠른 대전, 450 칼바람 나락, 2400 등 아수라장(무작위 총력전: 아수라장, `game_mode.rs` 의 `MAYHEM_QUEUES`), 1700·1710 아레나, 1900 URF, 그 밖 "기타".
- 이름·아이콘: 챔피언은 champion-summary, 스펠·룬·스타일은 룬 기능이 받아 둔 게임 데이터, 아이템은 선택 챔피언이 받아 둔 items.json 을 다시 쓴다. 챔피언 얼굴은 CommunityDragon `champion-icons/{id}.png`.
- 상세는 받은 경기를 gameId 별로 앱 실행 중 캐시(끝난 경기라 바뀌지 않음)하고, 이름은 보여 줄 때마다 붙인다. 이름표를 못 받았으면 `namesReady: false` 로 알려 화면이 3초 간격으로 다섯 번까지 받고, 다시 열 때도 받는다(추천 아이템도 같음). 목록은 `["lcu", "matches"]` 쿼리라 연결이 끊기면 지워진다.
- 갱신: 게임이 끝나면 `matches://changed`. 어떤 신호가 실제로 오는지(EndOfGame 직후 전적에 바로 들어가는지 포함) **확인 필요**라 gameflow 와 `/lol-match-history/` 이벤트 둘 다 본다.

#### 추천 스펠·점멸 위치 (`src-tauri/src/spells`)

- 추천 스펠: 추천 룬 응답의 `summonerSpellIds`(비공식 LCU 스키마 16.21 기준). `runeAutoApply` 가 켜져 있으면 챔피언을 확정했을 때 추천 1번의 스펠로 바꾼다. 지금 쓰는 스펠과 겹치는 스펠은 지금 칸에 두고, 점멸은 `flashKey` 를 따른다. 서로 다른 스펠 두 개가 아니면 추천을 쓰지 않는다. 룬 적용이 실패해도 스펠은 따로 적용한다.
- 챔피언마다 한 번만 바꾼다. 그 뒤에 직접 바꾼 스펠은 건드리지 않는다. 추천 카드를 직접 누르면 룬만 바뀐다.

- 설정 `flashKey`: `keep`(그대로, 기본 — 아무것도 안 함) / `D` / `F`. D = spell1, F = spell2.
- 추천 스펠을 쓰지 않을 때도 챔피언을 확정했을 때 한 번(챔피언마다), 점멸(id 4)이 반대 칸에 있으면 `PATCH /lol-champ-select/v1/session/my-selection` 으로 두 칸을 바꾼다. 점멸이 없거나 이미 맞으면 보내지 않는다.
- 소환사 주문 아이콘: iconPath `/lol-game-data/assets/DATA/Spells/Icons2D/...` 도 `/lol-game-data/assets/` 뒤를 소문자로 CommunityDragon `.../global/default/data/...` 에 이어 붙인다(실제 주소 200 확인).
- 룬·스펠 프리셋(저장·자동 기억)은 두지 않는다(제품 결정). 룬/스펠 자동 적용은 챔피언 확정 때 추천 1번만.

**실제 클라이언트로 확인 필요**: my-selection PATCH 본문·응답, 세션의 spell1Id·spell2Id, 점멸 id 4, 추천 룬 응답의 summonerSpellIds 가 채워져 오는지.

#### 이미지

CommunityDragon 공개 주소(키 필요 없음)를 쓴다. 프로필 아이콘 `rcp-be-lol-game-data/.../v1/profile-icons/{id}.jpg`, 티어 엠블럼 `rcp-fe-lol-shared-components/global/default/{tier}.png`(여백 없는 500x500, 소문자 iron~challenger, 언랭크는 `unranked.png`), 룬 아이콘 `rcp-be-lol-game-data/.../v1/perk-images/...` (모두 실제 주소 200 확인). 예전 `ranked-emblem/emblem-{tier}.png` 는 1280x720 캔버스에 문양이 작게 들어 있어 쓰지 않는다. 못 받으면 회색 자리.
지금은 `tauri.conf.json` 의 CSP 가 null 이라 그대로 로드된다. 나중에 CSP 를 켤 때 `img-src` 에 `https://raw.communitydragon.org` 를 허용해야 한다.

### 2. 앱 ↔ Vercel ↔ Riot API (소환사 검색)

```
React 화면 ──invoke──▶ Rust(reqwest) ──HTTPS──▶ lol-air.devwoodie.com/api/... ──HTTPS + X-Riot-Token──▶ Riot API
                          │                      (Next Route Handler, Vercel CDN 캐시)
                          └─ SQLite (search-cache.sqlite, 경기 상세 영구 저장)
```

- 앱은 Riot API 를 직접 부르지 않는다. 키가 앱에 들어가면 안 되기 때문이다. 키는 서버 환경 변수 `RIOT_API_KEY` 에만 있고 `X-Riot-Token` 헤더로만 보낸다. 오류 응답에는 짧은 한국어 문구만 넣고 Riot 원문·주소·키는 넣지 않는다.
- 다른 사람 검색에만 쓴다. 내 정보는 LCU 로 충분하다. 롤 연결과 무관하게 동작한다.
- 요청은 Rust 명령이 보낸다(웹뷰 CORS 를 피하고 경기를 SQLite 에 저장). 서버 주소는 화면의 `VITE_SEARCH_API_BASE`(개발 `http://localhost:3900` — apps/web 의 `next dev -p 3900` 고정 포트, 배포 `https://lol-air.devwoodie.com`)이고, Rust 는 이 두 종류(localhost·127.0.0.1 의 http, 배포 https)만 허용한다. 리다이렉트는 따라가지 않고, 2xx JSON 이 아닌 응답(3xx, HTML, JSON 아님, 모양 다름)은 "검색 서버에 연결할 수 없어요"로 본다(그 주소에 다른 서버가 떠 있는 경우). "소환사를 찾을 수 없어요"는 우리 서버가 404 + JSON `{ error }` 를 줄 때만.
- 켜기: `VITE_SEARCH_ENABLED`(개발 기본 켜짐, 배포 기본 꺼짐). 꺼져 있으면 "Riot 정식 API 키 승인 후 열려요".
- 추천: Riot API 에는 이름 일부로 찾는 기능이 없어서, 앱이 이미 본 이름(최근 검색, 내 전적 상세의 같이 한 사람, 검색 결과 상세에서 본 사람 — 태그 있는 Riot ID 만)을 PC 에 최대 200명 저장해(`lol-air:known-players`, 오래된 것부터 지움) 대소문자·공백 무시 포함 검색으로 최대 6명 보여 준다. 한글 조합 중 Enter 는 무시한다.
- 이름·아이콘: 롤 연결 없이도 보이게 CommunityDragon 한국어(ko_kr) game-data(champion-summary·summoner-spells·perks·perkstyles·items)를 Rust 가 한 번 받아 둔다.

| 서버 라우트                                      | Riot 호출                                                                                          | 응답 · 캐시                                                                                                                                                    |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/summoner?riotId=이름#태그&platform=kr` | account-v1 by-riot-id (지역) → summoner-v4 by-puuid (플랫폼) → league-v4 entries by-puuid (플랫폼) | `{ puuid, gameName, tagLine, profileIconId, summonerLevel, ranks: { solo, flex } }` (랭크는 LCU 랭크 모양) · `public, s-maxage=60, stale-while-revalidate=300` |
| `GET /api/matches?puuid=&start=0&count=10`       | match-v5 ids by-puuid (지역), count 최대 10                                                        | `{ matchIds }` · `public, s-maxage=60`                                                                                                                         |
| `GET /api/match/{matchId}`                       | match-v5 match (matchId 앞부분 플랫폼의 지역)                                                      | 화면에 필요한 필드만 줄인 경기(`SearchMatchSchema`) · `public, s-maxage=31536000, immutable`                                                                   |

- 입력은 zod 로 검증(riotId 는 구조만: `#` 하나, 이름 1~16·태그 1~5자, 글자 종류는 막지 않고 Riot 에 URL 인코딩해 그대로 넘김 — 앱과 같은 `checkRiotId`; 플랫폼 목록, puuid·matchId 형식)하고 틀리면 400. Riot 404 → 404 "소환사를 찾을 수 없어요"/"경기를 찾을 수 없어요", Riot 429 → 429 + `Retry-After` 그대로, 키 없음 → 503 "검색 서버 설정이 아직 안 됐어요", 그 밖 → 502. 오류는 `no-store`.
- 경기 모양: 서버가 match-v5 participant 에서 championId·champLevel·summoner1Id/2Id·핵심 룬(perks.styles[0].selections[0].perk)·보조 스타일(styles[1].style)·item0~6·KDA·CS(totalMinionsKilled + neutralMinionsKilled)·골드·피해량·시야·riotIdGameName/riotIdTagline·win·teamId·gameEndedInEarlySurrender 만 남겨 id 로 내려준다(`compactMatchV5`). 앱(Rust)은 이것을 내 전적(LCU)과 같은 `MatchSummary`·`MatchDetail` 로 바꿔 같은 화면 부품(전적 줄·상세 표)을 쓴다.
- **호출 제한의 한계**: Vercel 무료 플랜에서 IP 제한 기능이 되는지는 **확인 필요**. 지금은 인스턴스 메모리 토큰 버킷(IP 별 분당 약 30회, 최선 노력)과 Riot 429 존중뿐이다. 서버리스 인스턴스마다 따로 세고 다시 뜨면 비워지므로 정확한 제한이 아니다. 한 사람 검색은 우리 서버 요청 12회(소환사 1 + 목록 1 + 경기 10, 앱에 저장된 경기는 빠짐)라 한 IP 가 1분에 2~3명 정도 검색할 수 있다.
- 개발·확인용 가짜 Riot 서버: `scripts/mock-riot`(`pnpm mock:riot`). 검색 서버를 `RIOT_API_BASE_OVERRIDE=http://127.0.0.1:3901` 로 띄우면 모든 Riot 요청이 여기로 간다. 배포에서는 비워 둔다.

### 3. 트레이·창 숨김·단일 실행 (`src-tauri/src/tray`)

- 창 닫기(Mac 빨간 버튼·Windows 우리 닫기 버튼·Cmd+W·Alt+F4)는 `CloseRequested` 에서 `prevent_close` 후 창만 숨긴다. 자동 수락·룬/스펠 자동 적용·게임 잡힘 알림은 Rust 백엔드라 창이 숨겨져도 그대로 동작한다. 처음 한 번만 "LOL.AIR는 메뉴 막대(Windows: 작업 표시줄 알림 영역)에서 계속 실행 중이에요" 알림을 보낸다(본 적 있음은 settings.json 의 `trayHintShown`).
- 진짜 종료: 트레이 메뉴 "종료", Mac Cmd+Q. Dock 아이콘은 그대로 두고, 숨긴 채 Dock 아이콘을 누르면(Reopen) 창을 다시 보인다.
- 트레이 아이콘: Mac 은 한 줄 바람 단색 템플릿 이미지(`icons/tray/`, `pnpm logo` 가 만든다 — 알파만 써서 밝은·어두운 메뉴 막대에 맞춰 색이 바뀜), Windows 는 앱 아이콘. Mac 은 클릭하면 메뉴, Windows 는 왼쪽 클릭 = 창 열기, 오른쪽 클릭 = 메뉴.
- Windows 창 아이콘(`src-tauri/src/window_icon.rs`): Tauri 2.13 은 창에 작은 아이콘(`ICON_SMALL`)만 넣는다. Alt+Tab 은 큰 아이콘(`ICON_BIG`)을 써서 앱이 아이콘 없는 것처럼 보일 수 있으므로, 창을 보이기 전에 실행 파일에 든 아이콘을 직접 넣는다. 실제 Windows 화면은 **확인 필요**. Tauri 가 큰 아이콘도 넣게 되면([PR 16531](https://github.com/tauri-apps/tauri/pull/16531)) 이 코드는 지운다.
- 메뉴: 상태 줄("롤 클라이언트 연결됨 · 닉네임" / "롤을 기다리는 중", 누를 수 없음) · LOL.AIR 열기 · 자동 수락 (3초 뒤) · 룬/스펠 자동 적용 · 종료. 체크 메뉴는 저장된 설정을 뒤집고 `settings://changed` 를 보내 화면과 맞춘다. 화면에서 설정을 바꾸거나(`update_settings`) 연결 상태가 바뀌면(감시 작업) 메뉴 첫 줄·체크·툴팁("LOL.AIR · 롤 연결됨" / "LOL.AIR · 롤을 기다리는 중")을 다시 맞춘다. 상태는 기존 LcuState·SettingsState 만 읽는다.
- 로그인 시 자동 실행: `tauri-plugin-autostart`(macOS LaunchAgent, Windows 레지스트리 Run). 기본 켜짐: 설치된 앱을 켤 때 한 번 등록하고 `settings.json` 의 `autostartDecided` 에 남겨, 그 뒤 사용자가 끄면 다시 켜지 않는다(이 기능이 들어온 버전으로 업데이트한 사용자에게도 한 번 적용). Mac 에서 DMG 나 격리된 임시 경로로 켰을 때는 등록하지 않고 미룬다. 자동 실행으로 켜져도 직접 켰을 때처럼 창을 보인다. 등록할 때 붙이는 `--autostart` 인자는 이미 켜진 앱에 자동 실행이 겹쳤을 때 창을 앞으로 띄우지 않는 데만 쓴다(창은 `visible: false` 로 만들고 setup 에서 보인다 — macOS 설정 파일은 windows 배열을 통째로 바꾸므로 거기에도 `visible: false`). LCU 감시 등 백엔드는 창과 상관없이 setup 에서 늘 시작한다. 켜짐 여부의 주인은 OS 등록 상태라 따로 저장하지 않고 `get_autostart`/`set_autostart`(등록·해제 뒤 다시 읽음)로 다룬다. 개발 빌드(`debug_assertions`)에서는 개발용 실행 파일이 등록되지 않게 막고 화면에 "설치된 앱에서만 설정할 수 있어요". 트레이 메뉴에는 넣지 않는다(자주 바꾸는 설정이 아니고 메뉴가 길어져서).
- 두 번 실행 방지: `tauri-plugin-single-instance`. 이미 켜져 있으면 기존 창을 보여 주고 새 실행은 끝난다.
- 숨긴 창의 효과음(Web Audio)은 **확인 필요**. 게임 잡힘은 Rust 가 시스템 소리가 있는 데스크톱 알림을 보내므로 숨김 상태에서도 소리는 난다.

### 4. 자동 업데이트 (`src-tauri/src/updater`, `src/features/update`)

- `tauri-plugin-updater` 를 얇게 감싼다. 릴리스 빌드이고 `plugins.updater.pubkey` 가 있을 때만 플러그인을 붙인다(`updater_enabled`).
- 시작 30초 뒤 + 6시간마다 확인 → 새 버전이면 `download` 만(설치 안 함) → "준비됨"(`updater://changed`): 본문 오른쪽 아래 떠 있는 작은 알림("새 버전 v0.2.0 · 다시 시작해서 업데이트 / 나중에" — 나중에는 이번 실행 동안만 숨김, 화면 배치를 밀지 않으려고 떠 있는 형태), 트레이 메뉴에 "업데이트 설치 후 다시 시작 (v0.2.0)"(종료 위에 끼워 넣음), 설정 정보 "새 버전 v0.2.0 있음" + "업데이트"(최신이면 "최신 버전이에요", 수동 "업데이트 확인").
- 바쁜 게임 단계(ReadyCheck·ChampSelect·GameStart·InProgress·Reconnect·WaitingForStats·PreEndOfGame, LCU 에서 그때 읽음): 준비 알림을 미뤘다가 gameflow 이벤트로 게임이 끝나면 한 번 보낸다. 화면의 "다시 시작"은 `install_update(force: false)` 가 `inGame` 으로 막고 화면이 "게임이 끝난 뒤에 업데이트할게요 · 그래도 지금 업데이트"로 한 번 더 묻는다. 트레이 종료 시 설치도 바쁠 때는 하지 않는다.
- 트레이 "종료" 시 설치는 Windows 에서 설치 프로그램을 띄우고 앱을 끝내므로 `restart_after_install(false)` 로 다시 켜지지 않게 한다(실제 동작은 릴리스 빌드로 **확인 필요**).

## 캐시 전략

| 데이터         | 서버(Vercel CDN)                 | 앱                                                           |
| -------------- | -------------------------------- | ------------------------------------------------------------ |
| 끝난 경기 상세 | 1년(`immutable`, 10명이 공유)    | SQLite 영구 저장 + 화면 메모리(앱 실행 중)                   |
| 경기 ID 목록   | 1분                              | 화면 메모리 5분(앱 실행 중 유지, "더 보기"로 받은 묶음 포함) |
| 소환사·랭크    | 1분, 그 뒤 5분은 옛 값 주며 갱신 | 화면 메모리 5분, 검색 화면의 새로고침 버튼으로 바로 다시     |

- 처음 10판만 상세를 불러오고 "더 보기"로 10판씩.
- 앱 SQLite(`앱 데이터 폴더/search-cache.sqlite`, 표 `search_matches`)는 matchId 별로 서버가 준 경기를 저장한다. 다시 보면 서버에 묻지 않는다. 못 열면 메모리 캐시로 동작한다.
- 검색 화면 상태(입력·지금 소환사·이전 소환사·펼친 경기·스크롤)는 앱 실행 중에만 기억한다(껐다 켜면 처음부터, 최근 검색 목록만 저장).
- Riot 이 429 를 주면 서버가 `Retry-After` 를 그대로 넘기고, 앱은 "잠시 후 다시 시도해 주세요"를 보여 준다.
- 서버 DB 는 1차에 두지 않는다. 호출 제한에 걸리면 2차에 검토.

## 키 위치

| 키                            | 위치                                                              | 절대 두지 않는 곳               |
| ----------------------------- | ----------------------------------------------------------------- | ------------------------------- |
| Riot API 키                   | Vercel 환경 변수 `RIOT_API_KEY` (개발 중엔 `apps/web/.env.local`) | 코드, Git, 데스크톱 앱 바이너리 |
| Tauri 업데이트 서명 비공개 키 | 만든 컴퓨터의 `~/.tauri/lol-air.key`(백업) + GitHub Secrets       | 레포                            |
| LCU 토큰                      | 실행 중 메모리 (lockfile 에서 읽음)                               | 디스크 저장·로그                |

`.env*` 는 `.gitignore` 에 넣고, 값을 비운 `.env.example` 만 커밋한다. 비밀값 다루는 법은 [development.md](development.md#3-비밀값).
