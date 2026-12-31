import type { Metadata } from "next";
import { EN } from "../../../content/landing";
import { getLatestRelease } from "../../../lib/latest-release";
import { LANGUAGE_ALTERNATES } from "../../../lib/site";
import { Landing } from "../../_components/Landing";

export const metadata: Metadata = {
  alternates: { canonical: "/en", languages: LANGUAGE_ALTERNATES },
};

/** 소개 페이지(영어): Riot 심사자·해외 방문자용. 다운로드·버전은 한국어판과 같은 데이터 */
export default async function HomeEn() {
  const release = await getLatestRelease();
  return <Landing content={EN} release={release} />;
}
