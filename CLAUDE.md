# LOL.AIR — 에이전트 작업 규칙

가볍게 켜 두는 롤 보조 프로그램. 기획은 [docs/](docs/) 를 먼저 읽는다.

## 규칙

- 문서·커밋 메시지는 한국어로, 공개 레포라 외부인이 읽는 글로 쓴다. 개인 호칭을 쓰지 않는다.
- 커밋·푸시는 지시받았을 때만 한다.
- dev 서버(`pnpm dev:*`, `pnpm tauri dev`, `next dev`)와 빌드(`pnpm build`, `next build`, `tauri build`)를 직접 돌리지 않는다. 화면 확인은 사람이 한다.
- 앱 화면에 이모지를 쓰지 않는다. 아이콘은 `lucide-react`.
- **Riot API 키는 코드·Git·앱 바이너리에 절대 넣지 않는다.** 서버(Vercel) 환경 변수에만. `.env*` 는 커밋하지 않고 값을 비운 `.env.example` 만 둔다.
- LCU 는 Rust 층에서만 호출한다(웹뷰에서 직접 호출 불가). 인증서 예외는 `127.0.0.1` 에만.
- Riot 정책([docs/riot-policy.md](docs/riot-policy.md))을 어기는 기능은 만들지 않는다: 게임 메모리 읽기, 솔랭 팀원 전적, 게임 내 이득, 다른 사이트 스크래핑.
- 앱 안·소개 페이지에 비보증 문구를 유지한다.
- 확인이 안 된 LCU 엔드포인트·정책은 추측으로 단정하지 말고 "확인 필요"로 남긴다.
- 커밋 메시지와 출시:
  - 출시는 release-please 가 커밋 종류로 판단한다. `feat`(새 기능, 가운데 숫자 1.1.0), `fix`(버그 수정, 맨 뒤 숫자 1.0.1), `perf`(빨라짐)만 출시 PR 을 만들고 업데이트 노트에 나온다. `ci`·`docs`·`test`·`chore`·`refactor`·`style`·`build` 는 출시·노트에 나오지 않는다.
  - 앱 동작이 바뀌는 수정은 겉으로 안 보이는 버그라도 `fix`, 보안 때문에 라이브러리를 올린 것도 `fix`. 동작이 그대로인 코드 정리만 `refactor`.
  - 커밋 제목은 사용자가 읽는 업데이트 노트가 되므로 화면에서 보이는 말로 쓴다(코드 사정이 아니라).
  - 급히 출시해야 하면 커밋 본문에 `Release-As: X.Y.Z` 를 넣는다.
  - 릴리스 제목은 `LOL.AIR X.Y.Z`, 태그는 `vX.Y.Z`. 드래프트를 확인한 뒤 공개한다.

## 폴더

```
apps/desktop/            Tauri 2 + React + Vite + Tailwind v4
apps/desktop/src-tauri/  Rust: src/lcu, src/live, src/commands
apps/web/                Next.js App Router (소개 페이지 + app/api)
packages/shared/         @lol-air/shared — 공용 타입·zod 스키마
docs/                    기획 문서
```

## 확인 명령

```bash
pnpm install
pnpm typecheck                                   # 모든 패키지 tsc --noEmit
pnpm lint
pnpm test                                        # vitest
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml
cargo clippy --manifest-path apps/desktop/src-tauri/Cargo.toml
```
