# 배포

## 빌드

GitHub Actions + [tauri-action](https://github.com/tauri-apps/tauri-action) (`.github/workflows/`)

| 워크플로             | 언제                                                      | 하는 일                                                                                                                                                                    |
| -------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`             | main push, 수동 실행                                      | typecheck·lint·test·스크립트 테스트·prettier·cargo fmt·clippy·cargo test·화면 빌드 검사(Ubuntu, `#[ignore]` 테스트 제외)                                                   |
| `release.yml`        | release-please 가 부름, 비상용 `v*` 태그 push·손으로 실행 | Mac 유니버설(.dmg + 업데이트용 .app.tar.gz)·Windows NSIS(.exe) 빌드 → Releases **드래프트** + `latest.json`. 배포 앱은 `VITE_SEARCH_ENABLED=false`(정식 키 전이라 검색 끔) |
| `release-please.yml` | main push                                                 | "출시 vX.Y.Z" PR 을 열어 두고, 머지되면 태그·드래프트 릴리스를 만들고 `release.yml` 을 부른다                                                                              |

**CI 가 검사하는 범위**: CI 는 main 푸시에서만 돈다(PR 에서는 돌지 않음, Actions 탭에서 수동 실행 가능). 작업은 main 에 바로 커밋·푸시하고, 출시 봇의 "출시 vX.Y.Z" PR 은 버전·노트만 바꾸므로 머지 뒤 main 의 CI 로 확인한다. main 의 CI 에는 타입·린트·테스트·서식·Rust 검사와 함께 **화면 빌드 검사**(데스크톱 화면 `tsc && vite build` 를 배포와 같이 `VITE_SEARCH_ENABLED=false` 로, 소개 페이지 `next build` 를 Riot 키 없이)가 들어 있다. 설치 파일(Tauri 묶음·서명) 빌드 오류는 출시 빌드(드래프트)에서 잡힌다.

Windows 설치 파일은 Windows 머신에서 빌드해야 해서 Actions 를 쓴다. 공개 레포라 무료. 묶음 종류는 플랫폼별 설정 파일로 나눈다: `tauri.macos.conf.json`(app·dmg, 애드혹 서명 `signingIdentity: "-"`), `tauri.windows.conf.json`(nsis, msi 는 뺌 — 업데이트는 NSIS 기준).

### Windows 설치 창

`tauri.windows.conf.json` 의 `bundle.windows.nsis` 와 `apps/desktop/src-tauri/installer/` 로 꾸민다. 창 틀·버튼·진행 막대는 Windows 기본 모양이다.

- 그림: `sidebar.bmp`(처음·끝 화면 왼쪽, 164x314), `header.bmp`(나머지 화면 위쪽, 150x57). `pnpm logo` 가 만든다(`scripts/installer-art.mjs`).
- 문구: `Korean.nsh`. Tauri 의 한국어 문구를 통째로 대신하고, NSIS 에 들어 있는 `MUI_` 문구도 다시 정의한다. Tauri CLI 를 올릴 때 새 문구가 생겼는지 본다(빠진 이름은 빈칸이 된다). `pnpm test:scripts` 가 2.13.1 기준 이름과 말투를 확인한다.
- `hooks.nsh`: 폴더 화면의 긴 기본 설명을 비운다. Tauri 가 이 파일에는 BOM 을 붙이지 않아 한글을 쓰면 깨진다. ASCII 로만 쓴다.
- 실제 Windows 빌드와 화면은 **확인 필요**.

## 출시 절차 (release-please)

1. 평소처럼 커밋·푸시한다. 커밋 메시지 앞머리가 변경 내역을 정한다: `feat:` → "새 기능", `fix:` → "고친 것", `perf:` → "빨라진 것". 그 밖(`chore`·`ci`·`docs`·`test`·`refactor`·`style`·`build`)은 노트에 나오지 않는다. `feat` 는 다음 버전의 가운데 자리(0.1.0 → 0.2.0), `fix`·`perf` 는 끝자리(0.1.0 → 0.1.1)를 올린다.
2. main 에 push 될 때마다 봇(release-please)이 **"출시 vX.Y.Z"** PR 을 열거나 고쳐 둔다. PR 에는 이번 버전 CHANGELOG 와 버전 변경(루트·apps/desktop `package.json`, `Cargo.toml`, `.release-please-manifest.json`)이 들어 있다.
3. 출시할 때가 되면 그 PR 을 머지한다.
4. Actions 가 태그 `vX.Y.Z` 와 **드래프트** 릴리스(본문 = CHANGELOG)를 만들고, 이어서 `release.yml` 이 Mac·Windows 설치 파일과 `latest.json`(notes = 이번 버전 CHANGELOG)을 그 릴리스에 올린다.
5. Releases 에서 드래프트의 설치 파일을 확인하고 **공개(Publish)** → 사용자 앱이 업데이트를 받는다. 사람이 확인할 항목과 순서는 [development.md 의 출시](development.md#5-출시).

릴리스 제목은 **LOL.AIR X.Y.Z**(v 없음, 태그는 `vX.Y.Z`). release-please 경로는 `release-please.yml` 이 릴리스를 만든 뒤 제목을 바꾸고, 수동 경로는 `release.yml` 의 `releaseName` 이 정한다.

`/releases/latest/download/latest.json` 은 공개된(드래프트·프리릴리스가 아닌) 최신 릴리스에서만 받아진다. **드래프트를 공개해야 자동 업데이트가 퍼진다.**

설정 파일

| 파일                                   | 내용                                                                                                                                                                                                  |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `release-please-config.json`           | 한 패키지(`.`, node 방식), 태그 `vX.Y.Z`, PR 제목 "출시 v${version}", 한국어 변경 내역 구역, 드래프트(`draft: true`)·태그 바로 만들기(`force-tag-creation: true`), 같이 올릴 버전 파일(`extra-files`) |
| `.release-please-manifest.json`        | 마지막 출시 버전 (처음 `0.0.0`)                                                                                                                                                                       |
| `.github/workflows/release-please.yml` | 출시 PR 관리 → 릴리스가 만들어지면 그 릴리스 id 를 찾아 `release.yml` 을 `workflow_call` 로 부름 (GITHUB_TOKEN 으로 만든 태그는 다른 워크플로의 tag push 를 깨우지 못해서)                            |

- 버전이 들어가는 곳: 루트 `package.json`, `apps/desktop/package.json`, `apps/desktop/src-tauri/Cargo.toml` 은 출시 PR 이 올린다. `tauri.conf.json` 의 `version` 은 `"../package.json"` 을 가리켜 따로 바꾸지 않는다. **`Cargo.lock` 의 lol-air 항목은 release-please 가 못 바꾼다**(TOML 배열 필터 미지원) — 빌드는 `--locked` 를 쓰지 않아 문제없고, 다음에 로컬에서 cargo 를 돌리면 그 한 줄이 바뀌니 다음 커밋에 같이 넣는다.
- **첫 출시(0.1.0)**: 매니페스트가 `0.0.0` 이고 `bootstrap-sha` 이후 커밋만 보므로 변경 내역이 짧다. 이 설정을 넣는 커밋(또는 그 뒤 빈 커밋) 본문에 `Release-As: 0.1.0` 한 줄을 넣으면 첫 출시 PR 이 0.1.0 으로 열린다. 예: `git commit --allow-empty -m "chore: 첫 출시" -m "Release-As: 0.1.0"`
- **자동 공개로 바꾸기**: `release-please-config.json` 의 `"draft": true` 를 `false` 로. 그러면 머지하자마자 릴리스가 공개되고 설치 파일·`latest.json` 은 빌드가 끝난 뒤(수십 분) 올라간다 — 그 사이 앱의 업데이트 확인은 조용히 실패하고 다음 확인 때 다시 한다.
- 레포 설정: Settings → Actions → General → Workflow permissions 에서 **"Allow GitHub Actions to create and approve pull requests"** 를 켜야 봇이 PR 을 만든다. GITHUB_TOKEN 으로 만든 PR 에서는 CI(`ci.yml`)가 자동으로 돌지 않는다(GitHub 제한) — 출시 PR 은 버전·CHANGELOG 만 바꾸므로 머지 뒤 main 의 CI 로 확인한다.
- CHANGELOG.md 는 release-please 가 자기 서식으로 쓰므로 prettier 검사에서 뺐다(`.prettierignore`).

비상용 수동 출시: `pnpm version:bump X.Y.Z`(루트·apps/desktop `package.json`·`Cargo.toml`·`Cargo.lock`) → 커밋 → `git tag vX.Y.Z` → `git push --follow-tags` → `release.yml` 이 드래프트를 새로 만든다. **평소엔 쓰지 않는다**(매니페스트가 어긋나므로 쓴 뒤에는 `.release-please-manifest.json` 도 그 버전으로 맞춘다). `release.yml` 을 손으로 실행(workflow_dispatch)해도 같다.

### Secrets 넣기 (처음 한 번)

값을 화면·셸 기록에 남기지 않도록 파일에서 바로 넣는다.

```bash
gh secret set TAURI_SIGNING_PRIVATE_KEY < ~/.tauri/lol-air.key
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD   # 물어보면 비밀번호 입력 (붙여 넣기)
```

워크플로는 이 값을 환경 변수로만 넘기고 출력하지 않는다(GitHub 도 로그에서 가린다). Riot 키는 빌드에 필요 없다(검색 서버는 Vercel 환경 변수).

## 배포 경로

| 경로                             | 대상                                 |
| -------------------------------- | ------------------------------------ |
| GitHub Releases                  | Mac·Windows 공통, 자동 업데이트 원본 |
| Homebrew tap                     | Mac (아직 안 함)                     |
| winget                           | Windows (아직 안 함)                 |
| `lol-air.devwoodie.com` (Vercel) | 소개·다운로드 페이지                 |

## 서명

| 종류                          | 1차   | 이유                                                |
| ----------------------------- | ----- | --------------------------------------------------- |
| Tauri 업데이트 서명           | 함    | 무료. 비공개 키는 GitHub Secrets                    |
| OS 코드 서명 (Apple, Windows) | 안 함 | 비용 0원 유지. 필요하면 나중에 (Apple 연 99달러 등) |

## 자동 업데이트

- 흐름: 앱이 시작 30초 뒤 한 번, 그 뒤 6시간마다 `https://github.com/devwoodie/lol-air/releases/latest/download/latest.json` 을 확인하고, 새 버전이면 조용히 내려받아 둔다(실패해도 알림 없이 다음 확인 때 다시). 설치(재시작)는 사용자가 누를 때만 — 앱 화면 알림·설정 정보의 "업데이트"·트레이 "업데이트 설치 후 다시 시작". 챔피언 선택·게임 중에는 한 번 더 묻는다. 트레이 "종료"로 끌 때 게임 중이 아니면 그때 설치해 다음 실행부터 새 버전(Cmd+Q 는 그냥 종료).
- 서명 키: 공개 키는 `apps/desktop/src-tauri/tauri.conf.json` 의 `plugins.updater.pubkey`(minisign 공개 키 파일 내용 그대로, base64). 비공개 키와 비밀번호는 GitHub Secrets `TAURI_SIGNING_PRIVATE_KEY`·`TAURI_SIGNING_PRIVATE_KEY_PASSWORD` 에만 — 레포·로그에 절대 넣지 않는다. `bundle.createUpdaterArtifacts: true` 라서 릴리스 빌드에는 이 비공개 키가 환경 변수로 있어야 서명 파일·`latest.json` 이 만들어진다(없으면 빌드가 실패한다).
- **키 백업 필수**: 비공개 키를 잃어버려 새 키로 바꾸면, 이미 설치된 앱은 새 서명을 믿지 못해 자동 업데이트가 안 된다(사용자가 새 버전을 직접 받아 다시 설치해야 함). 비공개 키 파일과 비밀번호를 안전한 곳 두 군데 이상에 보관한다.
- 개발 빌드(`tauri dev`)와 공개 키가 비어 있는 빌드에서는 업데이트 플러그인을 붙이지 않는다(설정 정보에 "개발 버전").

## 소개 페이지·검색 서버 (Vercel)

`https://lol-air.devwoodie.com` (apps/web). Vercel 프로젝트의 Root Directory 는 `apps/web`. 환경 변수:

| 이름                     | 값                                                                              |
| ------------------------ | ------------------------------------------------------------------------------- |
| `RIOT_API_KEY`           | Riot 정식 키(승인 후). 없으면 검색 API 가 503 "검색 서버 설정이 아직 안 됐어요" |
| `RIOT_API_BASE_OVERRIDE` | 비워 둔다(가짜 Riot 서버로 개발할 때만 로컬에서 씀)                             |

다운로드 버튼은 서버가 GitHub API `releases/latest`(인증 없음, 5분 캐시 — 새 릴리스를 공개하면 최대 5분 뒤 반영, 호출은 시간당 약 12번)에서 공개된 최신 릴리스의 `.dmg`·`-setup.exe` 주소와 버전을 읽어 쓰고, 항상 Windows 버튼을 앞·주 버튼(글래시어)으로, Mac 을 뒤·보조 버튼으로 둔다(롤은 대부분 Windows 에서 해서 OS 감지 없이 고정, 휴대폰이면 PC 에서 내려받으라는 안내만). 못 받거나 공개 릴리스가 없으면 두 버튼 모두 `releases/latest` 페이지(새 탭)로 가고 버전은 숨긴다. 앱 화면 그림은 지금 HTML 흉내이고, 캡처를 `apps/web/public/screens/home.png` 에 넣고 `apps/web/lib/screens.ts` 의 값을 바꾸면 그 그림으로 바뀐다.

소개 페이지는 한국어 `/`(`app/(ko)`)와 영어 `/en`(`app/(en)`)이 루트 레이아웃을 따로 둬 `<html lang>` 이 각각 ko·en 이고, 문구는 `apps/web/content/landing.ts` 한 파일에 모여 있다(hreflang ko/en). 이용약관 `/terms`·개인정보처리방침 `/privacy`(한국어 먼저, 영어 아래, 시행일 2026-12-31, 문의 메일은 `apps/web/lib/legal.ts`)가 소개 페이지 바닥글·README·앱 설정 → 정보의 "법적 고지"에 연결돼 있다. Riot 사이트 소유 확인 파일은 `apps/web/public/riot.txt`(`https://lol-air.devwoodie.com/riot.txt`, Riot 이 준 문자열 한 줄·끝 줄바꿈 없음)이고 **지우지 않는다**([riot-policy](riot-policy.md#정식-키-신청)).

## 첫 실행 경고 안내

OS 코드 서명이 없어서 처음 한 번 경고가 뜬다. 소개 페이지·README·릴리스 본문에 짧게 안내한다.

| OS      | 경고                               | 여는 방법                                                                                                            |
| ------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Mac     | 공증이 없어 "확인되지 않은 개발자" | 시스템 설정 → 개인정보 보호 및 보안 → "그래도 열기", 또는 `xattr -dr com.apple.quarantine /Applications/LOL.AIR.app` |
| Windows | SmartScreen "Windows의 PC 보호"    | "추가 정보" → "실행"                                                                                                 |

내려받은 미서명 Mac 앱이 "손상됨"으로 막히지 않도록 애드혹 서명(`signingIdentity: "-"`)을 한다. Homebrew tap·winget 은 아직 등록하지 않았다(설치 때 quarantine 속성을 지워 경고 없이 열 수 있게 할 예정).
