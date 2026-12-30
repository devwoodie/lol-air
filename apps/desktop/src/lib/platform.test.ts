import { detectPlatform } from "./platform";

describe("detectPlatform", () => {
  it("Mac 웹뷰는 macos", () => {
    expect(
      detectPlatform("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15"),
    ).toBe("macos");
  });

  it("Windows 웹뷰는 windows", () => {
    expect(detectPlatform("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/131.0")).toBe("windows");
  });

  it("그 밖은 linux", () => {
    expect(detectPlatform("Mozilla/5.0 (X11; Linux x86_64)")).toBe("linux");
  });
});
