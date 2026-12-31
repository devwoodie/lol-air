import { describe, expect, it } from "vitest";
import {
  RELEASES_PAGE,
  detectOs,
  downloadButtons,
  parseLatestRelease,
  isMobileDevice,
} from "./release";

const GITHUB_LATEST = {
  tag_name: "v1.0.1",
  name: "LOL.AIR 1.0.1",
  draft: false,
  prerelease: false,
  html_url: "https://github.com/devwoodie/lol-air/releases/tag/v1.0.1",
  assets: [
    { name: "latest.json", browser_download_url: "https://example.com/latest.json" },
    { name: "LOL.AIR_1.0.1_universal.dmg", browser_download_url: "https://example.com/mac.dmg" },
    {
      name: "LOL.AIR_universal.app.tar.gz",
      browser_download_url: "https://example.com/app.tar.gz",
    },
    { name: "LOL.AIR_1.0.1_x64-setup.exe", browser_download_url: "https://example.com/win.exe" },
    {
      name: "LOL.AIR_1.0.1_x64-setup.exe.sig",
      browser_download_url: "https://example.com/win.sig",
    },
  ],
};

describe("최신 릴리스 읽기", () => {
  it("버전(v 없이)과 dmg·setup.exe 주소", () => {
    expect(parseLatestRelease(GITHUB_LATEST)).toEqual({
      version: "1.0.1",
      mac: "https://example.com/mac.dmg",
      windows: "https://example.com/win.exe",
    });
  });

  it("설치 파일이 없으면 그 칸만 null, 모양이 다르거나 드래프트면 null", () => {
    expect(parseLatestRelease({ ...GITHUB_LATEST, assets: [] })).toEqual({
      version: "1.0.1",
      mac: null,
      windows: null,
    });
    expect(parseLatestRelease({ message: "Not Found" })).toBeNull();
    expect(parseLatestRelease({ ...GITHUB_LATEST, draft: true })).toBeNull();
    expect(parseLatestRelease(null)).toBeNull();
  });
});

describe("다운로드 버튼", () => {
  const release = parseLatestRelease(GITHUB_LATEST);

  it("방문자 OS 를 앞에, 강조", () => {
    const mac = downloadButtons(release, "mac");
    expect(mac.map((b) => [b.os, b.primary])).toEqual([
      ["mac", true],
      ["windows", false],
    ]);
    expect(mac[0]).toMatchObject({ href: "https://example.com/mac.dmg", external: false });
    const windows = downloadButtons(release, "windows");
    expect(windows.map((b) => [b.os, b.primary])).toEqual([
      ["windows", true],
      ["mac", false],
    ]);
  });

  it("모르는 OS 는 Mac 먼저, 강조 없음", () => {
    expect(downloadButtons(release, "other").map((b) => [b.os, b.primary])).toEqual([
      ["mac", false],
      ["windows", false],
    ]);
  });

  it("릴리스를 못 받았거나 설치 파일이 없으면 릴리스 페이지로(새 탭)", () => {
    for (const button of downloadButtons(null, "mac")) {
      expect(button).toMatchObject({ href: RELEASES_PAGE, external: true });
    }
    const noWindows = downloadButtons(
      { version: "1.0.1", mac: "https://example.com/mac.dmg", windows: null },
      "windows",
    );
    expect(noWindows.find((b) => b.os === "windows")).toMatchObject({
      href: RELEASES_PAGE,
      external: true,
    });
    expect(noWindows.find((b) => b.os === "mac")).toMatchObject({ external: false });
  });
});

describe("방문자 OS", () => {
  it.each([
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15", "", "mac"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36", "", "windows"],
    ["Mozilla/5.0 (X11; Linux x86_64)", "", "other"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", "", "other"],
    ["Mozilla/5.0 (Linux; Android 14)", "", "other"],
    ["", "macOS", "mac"],
    ["", "Windows", "windows"],
  ])("%s / %s → %s", (userAgent, platform, os) => {
    expect(detectOs(userAgent, platform)).toBe(os);
  });
});

describe("휴대폰 판별 (PC에서 내려받으라는 안내)", () => {
  it.each([
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148", false, true],
    ["Mozilla/5.0 (Linux; Android 14) Mobile Safari", false, true],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", false, false],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64)", false, false],
    ["", true, true],
  ])("%s (hint %s) → %s", (userAgent, hint, mobile) => {
    expect(isMobileDevice(userAgent, hint)).toBe(mobile);
  });
});
