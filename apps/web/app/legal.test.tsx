import { DISCLAIMER_EN, DISCLAIMER_KO } from "@lol-air/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SiteFooter } from "./_components/SiteFooter";
import PrivacyPage, { metadata as privacyMetadata } from "./(ko)/privacy/page";
import TermsPage, { metadata as termsMetadata } from "./(ko)/terms/page";

const EMAIL = "ehddl453@naver.com";

/** 태그를 걷어 낸 글자 (HTML 이스케이프는 되돌림) */
function text(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

describe("개인정보처리방침 /privacy", () => {
  const html = renderToStaticMarkup(<PrivacyPage />);
  const body = text(html);

  it("한국어 먼저, 영어 아래(lang=en), 시행일", () => {
    expect(html.indexOf('id="ko"')).toBeLessThan(html.indexOf('id="en"'));
    expect(html).toMatch(/<section id="en" lang="en"/);
    expect(body).toContain("시행일: 2026년 12월 31일");
    expect(body).toContain("Effective date: December 31, 2026");
    expect(privacyMetadata.title).toContain("개인정보처리방침");
  });

  it("사실대로 적은 핵심 문구 (한·영)", () => {
    for (const phrase of [
      "로그인 정보를 받지 않고",
      "LOL.AIR 서버로 보내지 않아요",
      "데이터베이스에 저장하지 않아요",
      "쿠키와 방문 분석 도구를 쓰지 않아요",
      "만 14세 미만",
      "never asks for your Riot account username or password",
      "is not sent to LOL.AIR servers",
      "does not use cookies or visitor analytics tools",
    ]) {
      expect(body).toContain(phrase);
    }
  });

  it("저장 위치(Mac·Windows)와 외부 서비스", () => {
    expect(body).toContain("~/Library/Application Support/com.devwoodie.lolair");
    expect(body).toContain("%APPDATA%\\com.devwoodie.lolair");
    for (const service of [
      "Riot Games API",
      "GitHub",
      "CommunityDragon",
      "Data Dragon",
      "Vercel",
    ]) {
      expect(body).toContain(service);
    }
  });

  it("문의 이메일은 mailto 링크", () => {
    expect(html).toContain(`href="mailto:${EMAIL}"`);
  });
});

describe("이용약관 /terms", () => {
  const html = renderToStaticMarkup(<TermsPage />);
  const body = text(html);

  it("무료·보증 없음·비보증 문구(그대로)·Riot 약관·MIT·책임 제한·문의", () => {
    expect(body).toContain("무료로 제공해요");
    expect(body).toContain('provided "as is"');
    expect(body).toContain(DISCLAIMER_KO);
    expect(body).toContain(DISCLAIMER_EN);
    expect(html).toContain('href="https://www.riotgames.com/en/terms-of-service"');
    expect(html).toContain('href="https://github.com/devwoodie/lol-air/blob/main/LICENSE"');
    expect(body).toContain("MIT 라이선스");
    expect(body).toContain("게임 안에서 이득을 주는 기능이 없고");
    expect(body).toContain("Limitation of liability");
    expect(html).toContain(`href="mailto:${EMAIL}"`);
    expect(html).toContain('href="/privacy"');
    expect(termsMetadata.title).toContain("이용약관");
  });
});

describe("바닥글", () => {
  it("이용약관·개인정보처리방침 링크와 비보증 문구", () => {
    const html = renderToStaticMarkup(<SiteFooter version="1.1.0" />);
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/privacy"');
    expect(text(html)).toContain(DISCLAIMER_KO);
    expect(text(html)).toContain("v1.1.0");
  });
});
