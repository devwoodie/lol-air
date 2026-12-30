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

## 첫 실행 경고 안내

OS 코드 서명이 없어서 처음 한 번 경고가 뜬다. 소개 페이지에 그림으로 안내한다.

| OS             | 경고                   | 여는 방법                                         |
| -------------- | ---------------------- | ------------------------------------------------- |
| Mac            | "확인되지 않은 개발자" | 시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기 |
| Windows        | SmartScreen            | "추가 정보" → "실행"                              |
| Mac (Homebrew) | 없음                   | 설치 때 quarantine 속성 제거                      |
