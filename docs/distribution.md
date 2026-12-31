# 배포

## 빌드

GitHub Actions + [tauri-action](https://github.com/tauri-apps/tauri-action)

1. 버전 태그(`v*`) 푸시
2. Mac(유니버설: Apple Silicon + Intel)·Windows 설치 파일 빌드
3. GitHub Releases 에 올림
4. updater 용 `latest.json` 생성

Windows 설치 파일은 Windows 머신에서 빌드해야 해서 Actions 를 쓴다. 공개 레포라 무료.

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

OS 코드 서명이 없어서 처음 한 번 경고가 뜬다. 소개 페이지에 그림으로 안내한다.

| OS             | 경고                   | 여는 방법                                         |
| -------------- | ---------------------- | ------------------------------------------------- |
| Mac            | "확인되지 않은 개발자" | 시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기 |
| Windows        | SmartScreen            | "추가 정보" → "실행"                              |
| Mac (Homebrew) | 없음                   | 설치 때 quarantine 속성 제거                      |
