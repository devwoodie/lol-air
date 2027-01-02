import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { encodeBmp } from "./installer-art.mjs";

const TAURI = join(dirname(fileURLToPath(import.meta.url)), "../apps/desktop/src-tauri");
const config = JSON.parse(await readFile(join(TAURI, "tauri.windows.conf.json"), "utf8"));
const nsis = config.bundle.windows?.nsis ?? {};

/** tauri-cli 2.13.1 의 languages/Korean.nsh 에 있는 이름. 우리 파일이 통째로 대신하므로 하나라도 빠지면 빈칸이 된다 */
const TAURI_STRINGS = [
  "addOrReinstall",
  "alreadyInstalled",
  "alreadyInstalledLong",
  "appRunning",
  "noPermissionToCloseApp",
  "appRunningOkKill",
  "chooseMaintenanceOption",
  "chooseHowToInstall",
  "createDesktop",
  "dontUninstall",
  "dontUninstallDowngrade",
  "failedToKillApp",
  "installingWebview2",
  "newerVersionInstalled",
  "older",
  "olderOrUnknownVersionInstalled",
  "silentDowngrades",
  "unableToUninstall",
  "uninstallApp",
  "uninstallBeforeInstalling",
  "unknown",
  "webview2AbortError",
  "webview2DownloadError",
  "webview2DownloadSuccess",
  "webview2Downloading",
  "webview2InstallError",
  "webview2InstallSuccess",
  "deleteAppData",
];

/** 24비트 무압축 BMP 인지 보고 크기를 돌려준다 (NSIS 가 읽는 형식) */
function bmpSize(bmp) {
  assert.equal(bmp.toString("latin1", 0, 2), "BM");
  assert.equal(bmp.readUInt32LE(2), bmp.length);
  assert.equal(bmp.readUInt16LE(28), 24);
  assert.equal(bmp.readUInt32LE(30), 0);
  return [bmp.readInt32LE(18), bmp.readInt32LE(22)];
}

test("RGBA 를 아래줄부터 BGR 로 담고 줄을 4바이트에 맞춘다", () => {
  const red = [255, 0, 0, 255];
  const blue = [0, 0, 255, 255];
  const bmp = encodeBmp(Uint8Array.from([...red, ...blue]), 1, 2);
  assert.deepEqual(bmpSize(bmp), [1, 2]);
  assert.deepEqual([...bmp.subarray(54)], [255, 0, 0, 0, 0, 0, 255, 0]);
});

test("설치 창 그림이 권장 크기의 BMP 로 들어 있다", async () => {
  assert.deepEqual(bmpSize(await readFile(join(TAURI, nsis.sidebarImage))), [164, 314]);
  assert.deepEqual(bmpSize(await readFile(join(TAURI, nsis.headerImage))), [150, 57]);
});

test("설치 창은 한국어로 나오고 우리 아이콘을 쓴다", async () => {
  assert.deepEqual(nsis.languages, ["Korean"]);
  assert.ok((await readFile(join(TAURI, nsis.installerIcon))).length > 0);
});

test("설치 문구에 빠진 이름과 딱딱한 말투가 없다", async () => {
  const text = await readFile(join(TAURI, nsis.customLanguageFiles.Korean), "utf8");
  const strings = new Map(
    [...text.matchAll(/^LangString (\S+) \$\{LANG_KOREAN\} "(.*)"$/gm)].map((m) => [m[1], m[2]]),
  );
  for (const name of TAURI_STRINGS) assert.ok(strings.get(name), `${name} 없음`);
  for (const [name, value] of strings) {
    assert.doesNotMatch(value, /니다|십시오|\((을|를|이|가)\)/, name);
  }
});

test("후크 파일은 ASCII 만 쓰고, 부르는 문구가 언어 파일에 있다", async () => {
  // Tauri 는 언어 파일에만 BOM 을 붙인다. 후크에 한글을 쓰면 설치 창에서 깨진다
  const hooks = await readFile(join(TAURI, nsis.installerHooks), "utf8");
  assert.match(hooks, /^[\x00-\x7f]*$/);
  const text = await readFile(join(TAURI, nsis.customLanguageFiles.Korean), "utf8");
  for (const [, name] of hooks.matchAll(/\$\((\w+)\)/g)) {
    assert.ok(text.includes(`LangString ${name} `), `${name} 없음`);
  }
});
