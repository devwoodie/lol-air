# 배포

## 빌드

GitHub Actions + [tauri-action](https://github.com/tauri-apps/tauri-action) (`.github/workflows/`)

| 워크플로      | 언제                              | 하는 일                                                                                                                                                                    |
| ------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`      | main push, PR                     | typecheck·lint·test·스크립트 테스트·prettier·cargo fmt·clippy·cargo test (Ubuntu, 네트워크가 필요한 `#[ignore]` 테스트는 안 돌림)                                          |
| `release.yml` | `v*` 태그 push (또는 손으로 실행) | Mac 유니버설(.dmg + 업데이트용 .app.tar.gz)·Windows NSIS(.exe) 빌드 → Releases **드래프트** + `latest.json`. 배포 앱은 `VITE_SEARCH_ENABLED=false`(정식 키 전이라 검색 끔) |

Windows 설치 파일은 Windows 머신에서 빌드해야 해서 Actions 를 쓴다. 공개 레포라 무료. 묶음 종류는 플랫폼별 설정 파일로 나눈다: `tauri.macos.conf.json`(app·dmg, 애드혹 서명 `signingIdentity: "-"`), `tauri.windows.conf.json`(nsis, msi 는 뺌 — 업데이트는 NSIS 기준).

## 출시 절차

1. `pnpm version:bump X.Y.Z` — apps/desktop/package.json · tauri.conf.json · Cargo.toml · Cargo.lock 의 버전을 한 번에 바꾼다(형식 검사, git 명령은 실행하지 않음)
2. 바뀐 파일 커밋
3. `git tag vX.Y.Z`
4. `git push --follow-tags` (태그 포함)
5. Actions 의 Release 가 끝나면 GitHub Releases 의 드래프트를 확인하고 **공개(Publish)**

`/releases/latest/download/latest.json` 은 공개된(드래프트·프리릴리스가 아닌) 최신 릴리스에서만 받아진다. **드래프트를 공개해야 자동 업데이트가 퍼진다.** 첫 출시는 0.1.0.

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
| Homebrew tap                     | Mac                                  |
| winget                           | Windows                              |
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

## 첫 실행 경고 안내

OS 코드 서명이 없어서 처음 한 번 경고가 뜬다. 소개 페이지에 그림으로 안내한다(릴리스 본문에도 짧게).

- Mac: 공증이 없어 "확인되지 않은 개발자" 경고 → 시스템 설정 → 개인정보 보호 및 보안 → "그래도 열기". 내려받은 미서명 앱이 "손상됨"으로 막히지 않도록 애드혹 서명(`signingIdentity: "-"`)을 한다.
- Windows: SmartScreen "Windows의 PC 보호" → "추가 정보" → "실행".

Homebrew tap·winget 등록은 첫 출시 뒤에 한다.

| OS             | 경고                   | 여는 방법                                         |
| -------------- | ---------------------- | ------------------------------------------------- |
| Mac            | "확인되지 않은 개발자" | 시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기 |
| Windows        | SmartScreen            | "추가 정보" → "실행"                              |
| Mac (Homebrew) | 없음                   | 설치 때 quarantine 속성 제거                      |
