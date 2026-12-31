<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="packages/shared/brand/lockup.svg" />
    <source media="(prefers-color-scheme: light)" srcset="packages/shared/brand/lockup-light.svg" />
    <img src="packages/shared/brand/lockup-light.svg" alt="LOL.AIR" width="320" />
  </picture>
</p>

<p align="center"><strong>가볍게 켜 두는 롤 보조 프로그램</strong><br />Windows · Mac · 무료</p>

<p align="center">
  <a href="https://github.com/devwoodie/lol-air/releases/latest"><img src="https://img.shields.io/github/v/release/devwoodie/lol-air?label=%EB%B2%84%EC%A0%84&color=b4ecf7&labelColor=26262e" alt="최신 버전" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/devwoodie/lol-air?label=%EB%9D%BC%EC%9D%B4%EC%84%A0%EC%8A%A4&color=b4ecf7&labelColor=26262e" alt="라이선스" /></a>
  <a href="https://github.com/devwoodie/lol-air/actions/workflows/ci.yml"><img src="https://github.com/devwoodie/lol-air/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
</p>

<h3 align="center">
  <a href="https://github.com/devwoodie/lol-air/releases/latest">Windows 다운로드</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/devwoodie/lol-air/releases/latest">Mac 다운로드</a>
</h3>

<p align="center"><a href="https://lol-air.devwoodie.com">lol-air.devwoodie.com</a></p>

> **English** — LOL.AIR is a lightweight, free League of Legends companion for Mac and Windows.
> It auto-accepts matches, applies Riot's recommended runes when you lock in, and shows your match history from the League client.
> It also shows LP changes after ranked games and your queue time, and supports ARAM recommendations.
> It only uses the League client API and Live Client Data that Riot makes available, never reads game memory and gives no in-game advantage.
>
> English website: [https://lol-air.devwoodie.com/en](https://lol-air.devwoodie.com/en)

<!-- 화면 그림: 실제 앱 캡처가 생기면 docs/screens/home.png 로 넣고 아래 src 를 바꾼다 -->
<p align="center">
  <img src="docs/brand/og-preview.png" alt="LOL.AIR" width="720" />
</p>

## 할 수 있는 것

| 기능                    | 내용                                                           |
| ----------------------- | -------------------------------------------------------------- |
| 자동 수락               | 게임이 잡히면 3초 뒤 알아서 수락해요. 알림과 효과음도 함께     |
| 추천 룬 자동 적용       | Riot 추천 룬 3개 중 하나를 챔피언 확정 때 바로 적용해요        |
| 선택 챔피언             | 고른 챔피언의 룬·게임 속 추천 아이템·스킬을 한 화면에서        |
| 내 전적                 | 최근 20판과 10명 상세 기록을 롤 클라이언트에서 바로            |
| 메뉴 막대에 조용히 상주 | 창을 닫아도 뒤에서 동작하고, 로그인할 때 자동으로 켤 수 있어요 |
| 자동 업데이트           | 새 버전을 알아서 받아 두고, 누르면 바로 바뀌어요               |
| LP 변화 알림            | 랭크 게임이 끝나면 오르고 내린 LP와 승급·강등을 알려 줘요      |
| 매칭 대기 시간          | 매칭 중이면 홈 위에 지난 시간과 예상 시간을 보여 줘요          |
| 칼바람 나락             | 칼바람에서는 칼바람용 추천 룬·아이템을 보여 줘요               |

곧: 소환사 검색(`이름#태그`) — Riot 정식 API 키 승인 후 열려요.

## 설치

**Mac** — 내려받은 dmg를 열고 LOL.AIR를 응용 프로그램 폴더로 끌어 넣어요. 처음 열 때 경고가 뜨면 시스템 설정 → 개인정보 보호 및 보안 → **그래도 열기**. 또는 터미널에서:

```bash
xattr -dr com.apple.quarantine /Applications/LOL.AIR.app
```

**Windows** — 내려받은 setup.exe를 실행해요. "Windows의 PC 보호" 창이 뜨면 **추가 정보** → **실행**.

경고가 뜨는 건 개인이 만든 무료 앱이라 유료 코드 서명 인증서가 없어서예요. 코드는 모두 이 레포에 공개돼 있어요.

## 자주 묻는 질문

- **무료인가요?** 네, 무료예요. 광고나 결제도 없어요.
- **계정이 정지되지 않나요?** Riot이 공개한 롤 클라이언트 API와 Live Client Data만 써요. 게임 메모리를 읽지 않고, 게임 안에서 이득을 주는 기능도 없어요.
- **개인정보는요?** Riot 계정 로그인 정보를 받지 않아요. 설정과 기록은 내 PC에만 저장돼요.

<details>
<summary><strong>개발자용</strong></summary>

### 구조

```
apps/
  desktop/   Tauri 2 + React 데스크톱 앱 (Rust: LCU 연결·자동 수락·룬·트레이·업데이트)
  web/       Next.js 소개 페이지 + 소환사 검색 API (Vercel)
packages/
  shared/    앱과 웹이 함께 쓰는 타입·zod 스키마 (@lol-air/shared)
scripts/     가짜 롤 클라이언트(mock-lcu)·가짜 Riot 서버(mock-riot)·로고 생성·버전 올리기
docs/        기획·구조·배포 문서
```

### 시작하기

Node.js 24(`.nvmrc`), pnpm(`packageManager`), Rust stable, [Tauri 사전 준비](https://v2.tauri.app/start/prerequisites/).

```bash
pnpm install
pnpm dev:desktop   # 데스크톱 앱
pnpm dev:web       # 소개 페이지·검색 API (localhost:3900)
pnpm mock:lcu      # 롤 없이 확인하는 가짜 롤 클라이언트
```

환경 준비·확인 명령·비밀값·작업 흐름·출시 절차는 [docs/development.md](docs/development.md), 전체 문서 목차는 [docs/README.md](docs/README.md).

</details>

## 고지

LOL.AIR isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

LOL.AIR는 Riot Games의 보증을 받지 않았으며, Riot Games 또는 Riot Games 자산의 제작·관리에 공식적으로 관여하는 누구의 견해나 의견도 반영하지 않습니다. Riot Games 및 관련 모든 자산은 Riot Games, Inc.의 상표 또는 등록 상표입니다.

[이용약관](https://lol-air.devwoodie.com/terms) · [개인정보처리방침](https://lol-air.devwoodie.com/privacy) · [MIT 라이선스](LICENSE)
