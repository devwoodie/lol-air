import { DISCLAIMER_EN, DISCLAIMER_KO } from "@lol-air/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EN, KO } from "../content/landing";
import EnLayout, { metadata as enLayoutMetadata } from "./(en)/layout";
import { metadata as enPageMetadata } from "./(en)/en/page";
import KoLayout, { metadata as koLayoutMetadata } from "./(ko)/layout";
import { metadata as koPageMetadata } from "./(ko)/page";
import { metadata as termsMetadata } from "./(ko)/terms/page";
import { Landing } from "./_components/Landing";

const RELEASE = {
  version: "1.1.0",
  mac: "https://example.test/LOL.AIR_1.1.0_universal.dmg",
  windows: "https://example.test/LOL.AIR_1.1.0_x64-setup.exe",
};

function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

describe("영어 소개 페이지 /en", () => {
  const html = renderToStaticMarkup(<Landing content={EN} release={RELEASE} />);
  const body = text(html);

  it("첫 화면·기능 6개·Coming soon·설치·FAQ 5개가 영어", () => {
    expect(body).toContain("A lightweight League of Legends companion");
    expect(body).toContain("Coming soon: Summoner Search");
    expect(html.match(/<li class="[^"]*rounded-xl bg-air-surface p-4/g)).toHaveLength(6);
    for (const phrase of [
      "Auto-accept",
      "Recommended runes",
      "Open Anyway",
      "More info",
      "Run anyway",
    ]) {
      expect(body).toContain(phrase);
    }
    expect(body).toContain("xattr -dr com.apple.quarantine /Applications/LOL.AIR.app");
    expect(html.match(/<details/g)).toHaveLength(5);
    expect(body).toContain("Can my account get banned?");
  });

  it("한글이 섞이지 않는다 (언어 전환의 '한국어'와 앱 화면 미리보기 그림만 예외)", () => {
    const withoutPreview = html.replace(/<div role="img"[\s\S]*?<\/section>/, "");
    const hangul = text(withoutPreview).match(/[가-힣]+/g) ?? [];
    expect(hangul).toEqual(["한국어"]);
  });

  it("다운로드·버전은 같은 데이터, 버튼은 영어", () => {
    expect(html).toContain(`href="${RELEASE.mac}"`);
    expect(html).toContain(`href="${RELEASE.windows}"`);
    expect(body).toContain("Download for Mac");
    expect(body).toContain("v1.1.0 · Windows 10 or later · Mac (Apple silicon & Intel) · Free");
    // Windows 가 앞·주 버튼, Mac 은 뒤·보조
    expect(html.indexOf(RELEASE.windows)).toBeLessThan(html.indexOf(RELEASE.mac));
    expect(html).toMatch(new RegExp(`href="${RELEASE.windows}"[^>]*bg-air-accent`));
    expect(html).toMatch(
      new RegExp(`href="${RELEASE.mac.replace(/\./g, "\\.")}"[^>]*bg-air-surface`),
    );
  });

  it("바닥글은 비보증 영어 원문만, 약관은 영어 부분으로", () => {
    expect(body).toContain(DISCLAIMER_EN);
    expect(body).not.toContain(DISCLAIMER_KO);
    expect(html).toContain('href="/terms#en"');
    expect(html).toContain('href="/privacy#en"');
  });

  it("언어 전환: EN 은 지금 페이지, 한국어는 / 로 가는 링크", () => {
    expect(html).toMatch(/<span aria-current="page" lang="en"[^>]*>EN<\/span>/);
    expect(html).toMatch(/<a href="\/" hrefLang="ko" lang="ko"[^>]*>한국어<\/a>/);
  });
});

describe("한국어 소개 페이지 /", () => {
  const html = renderToStaticMarkup(<Landing content={KO} release={RELEASE} />);
  const body = text(html);

  it("문구는 그대로", () => {
    expect(body).toContain("가볍게 켜 두는 롤 보조 프로그램");
    expect(body).toContain("자동 수락, 추천 룬 자동 적용, 전적까지. 롤을 켜면 알아서 연결돼요.");
    expect(body).toContain("곧: 소환사 검색 (Riot 정식 키 승인 후)");
    expect(body).toContain("v1.1.0 · Windows 10 이상 · Mac(M칩·인텔) · 무료");
    expect(html.indexOf(RELEASE.windows)).toBeLessThan(html.indexOf(RELEASE.mac));
    expect(body).toContain("Windows 다운로드");
    expect(body).toContain("Mac 다운로드");
    expect(body).not.toContain("내려받기");
    expect(body).toContain("시스템 설정 → 개인정보 보호 및 보안 → 아래쪽의 그래도 열기");
    expect(html).toContain('<b class="text-air-text">추가 정보</b>를 눌러요.');
    expect(body).toContain(DISCLAIMER_KO);
    expect(body).toContain(DISCLAIMER_EN);
    expect(html).toContain('href="/terms"');
  });

  it("언어 전환: 한국어는 지금 페이지, EN 은 /en 링크", () => {
    expect(html).toMatch(/<span aria-current="page" lang="ko"[^>]*>한국어<\/span>/);
    expect(html).toMatch(/<a href="\/en" hrefLang="en" lang="en"[^>]*>EN<\/a>/);
  });
});

describe("<html lang> 와 metadata", () => {
  it("루트 레이아웃이 언어별 lang", () => {
    expect(renderToStaticMarkup(<KoLayout>x</KoLayout>)).toMatch(/^<html lang="ko"/);
    expect(renderToStaticMarkup(<EnLayout>x</EnLayout>)).toMatch(/^<html lang="en"/);
  });

  it("영어판 title·description·openGraph en_US", () => {
    expect(enLayoutMetadata.title).toBe("LOL.AIR — A lightweight League of Legends companion");
    expect(enLayoutMetadata.description).toMatch(/^A lightweight/);
    expect(enLayoutMetadata.openGraph).toMatchObject({ locale: "en_US", url: "/en" });
    expect(koLayoutMetadata.openGraph).toMatchObject({ locale: "ko_KR", url: "/" });
  });

  it("hreflang ko/en 은 소개 페이지 두 곳에, 약관은 자기 주소가 canonical", () => {
    const languages = { ko: "/", en: "/en", "x-default": "/" };
    expect(koPageMetadata.alternates).toEqual({ canonical: "/", languages });
    expect(enPageMetadata.alternates).toEqual({ canonical: "/en", languages });
    expect(termsMetadata.alternates).toEqual({ canonical: "/terms" });
  });
});
