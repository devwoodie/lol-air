import type { Metadata } from "next";
import { KO } from "../../content/landing";
import { getLatestRelease } from "../../lib/latest-release";
import { LANGUAGE_ALTERNATES } from "../../lib/site";
import { Landing } from "../_components/Landing";

/** 언어별 주소는 소개 페이지에만 (약관 페이지가 canonical "/" 를 물려받지 않게) */
export const metadata: Metadata = {
  alternates: { canonical: "/", languages: LANGUAGE_ALTERNATES },
};

/** 소개 페이지(한국어): 무엇인지 알고 바로 내려받는 곳 (Riot 정식 키 신청의 제품 웹사이트) */
export default async function Home() {
  const release = await getLatestRelease();
  return <Landing content={KO} release={release} />;
}
