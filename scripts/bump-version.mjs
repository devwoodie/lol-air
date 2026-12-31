// 비상용 수동 버전 올리기: `pnpm version:bump 0.2.0`. 평소에는 release-please 가 출시 PR 에서 올린다.
//   package.json(루트) · apps/desktop/package.json · src-tauri/Cargo.toml · src-tauri/Cargo.lock(lol-air 항목)
//   (tauri.conf.json 의 version 은 "../package.json" 을 가리켜 따로 바꾸지 않는다)
// git 명령은 실행하지 않는다. 커밋·태그(vX.Y.Z)·푸시는 사람이 한다(docs/distribution.md).
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DESKTOP = join(ROOT, "apps/desktop");
const TAURI = join(DESKTOP, "src-tauri");

/** 출시 버전은 X.Y.Z (미리보기 -beta.1 같은 꼬리도 허용, + 빌드 메타는 거부) */
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z.-]+)?$/;

export function isValidVersion(version) {
  return SEMVER.test(version);
}

/** package.json 의 맨 위(들여쓰기 2칸) "version" 한 줄만 바꾼다 — 나머지 서식은 그대로 */
export function setJsonVersion(text, version) {
  if (typeof JSON.parse(text).version !== "string") throw new Error("version 필드가 없습니다");
  return text.replace(/^( {2}"version": ")[^"]*(")/m, `$1${version}$2`);
}

/** Cargo.toml 의 [package] version 한 줄 */
export function setCargoTomlVersion(text, version) {
  const pattern = /(\[package\][^[]*?\nversion\s*=\s*")[^"]*(")/;
  if (!pattern.test(text)) throw new Error("[package] version 을 찾지 못했습니다");
  return text.replace(pattern, `$1${version}$2`);
}

/** Cargo.lock 의 lol-air 패키지 항목 */
export function setCargoLockVersion(text, version, name = "lol-air") {
  const pattern = new RegExp(`(\\[\\[package\\]\\]\\nname = "${name}"\\nversion = ")[^"]*(")`);
  if (!pattern.test(text)) throw new Error(`Cargo.lock 에서 ${name} 를 찾지 못했습니다`);
  return text.replace(pattern, `$1${version}$2`);
}

const FILES = [
  { path: join(ROOT, "package.json"), update: setJsonVersion },
  { path: join(DESKTOP, "package.json"), update: setJsonVersion },
  { path: join(TAURI, "Cargo.toml"), update: setCargoTomlVersion },
  { path: join(TAURI, "Cargo.lock"), update: setCargoLockVersion },
];

async function main() {
  const version = process.argv[2]?.replace(/^v/, "");
  if (!version || !isValidVersion(version)) {
    process.stderr.write("사용법: pnpm version:bump X.Y.Z (예: 0.2.0)\n");
    process.exit(1);
  }
  // 모두 바꿀 수 있는지 먼저 확인하고 나서 쓴다(중간에 실패해 일부만 바뀌지 않게)
  const updated = await Promise.all(
    FILES.map(async ({ path, update }) => ({
      path,
      text: update(await readFile(path, "utf8"), version),
    })),
  );
  await Promise.all(updated.map(({ path, text }) => writeFile(path, text)));
  process.stdout.write(
    `${updated.map(({ path }) => path.replace(`${ROOT}/`, "")).join("\n")}\n→ ${version}\n` +
      `다음: 커밋 → git tag v${version} → git push --follow-tags (docs/distribution.md)\n`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(
      `버전을 바꾸지 못했습니다: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exit(1);
  });
}
