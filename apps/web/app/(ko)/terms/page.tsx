import { DISCLAIMER_EN, DISCLAIMER_KO } from "@lol-air/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { Bullets, Clause, LegalPage, Mail } from "../../_components/LegalPage";
import { CONTACT_EMAIL, EFFECTIVE_DATE, LICENSE_URL, RIOT_TERMS_URL } from "../../../lib/legal";

export const metadata: Metadata = {
  alternates: { canonical: "/terms" },
  title: "이용약관 · Terms of Service — LOL.AIR",
  description: "LOL.AIR 이용약관: 무료 제공, 보증 없음, Riot Games 비보증, 책임 제한, 문의",
};

const LINK = "text-air-accent underline-offset-2 hover:underline";

function Korean() {
  return (
    <>
      <Clause title="서비스">
        <p>
          LOL.AIR는 리그 오브 레전드를 돕는 데스크톱 앱과 소개 페이지, 소환사 검색 서버예요. 모두
          무료로 제공해요.
        </p>
      </Clause>
      <Clause title="있는 그대로 제공">
        <p>
          LOL.AIR는 있는 그대로 제공되며, 기능이 항상 동작하거나 오류가 없다는 등의 어떤 보증도 하지
          않아요.
        </p>
      </Clause>
      <Clause title="Riot Games와의 관계">
        <p>{DISCLAIMER_KO}</p>
      </Clause>
      <Clause title="이용자가 지킬 것">
        <Bullets
          items={[
            <>
              LOL.AIR를 쓸 때도{" "}
              <a href={RIOT_TERMS_URL} className={LINK}>
                Riot Games 서비스 약관
              </a>
              과 정책을 지켜야 해요.
            </>,
            "LOL.AIR에는 게임 안에서 이득을 주는 기능이 없고, 게임 메모리를 읽거나 바꾸지 않아요. Riot Games가 공개한 롤 클라이언트 기능과 API만 써요.",
          ]}
        />
      </Clause>
      <Clause title="변경과 중단">
        <p>
          기능은 바뀌거나 사라질 수 있고, 서비스는 미리 알리지 않고 중단될 수 있어요. Riot Games의
          정책이나 API가 바뀌면 일부 기능이 동작하지 않을 수 있어요.
        </p>
      </Clause>
      <Clause title="소스 코드">
        <p>
          LOL.AIR의 소스 코드는{" "}
          <a href={LICENSE_URL} className={LINK}>
            MIT 라이선스
          </a>
          로 GitHub에 공개돼 있어요.
        </p>
      </Clause>
      <Clause title="책임 제한">
        <p>
          법이 허용하는 범위에서, LOL.AIR와 만든 사람은 서비스를 쓰거나 쓰지 못해 생긴 어떤 손해에도
          책임지지 않아요.
        </p>
      </Clause>
      <Clause title="약관 변경">
        <p>약관이 바뀌면 이 페이지에 바뀐 내용과 시행일을 알려요.</p>
      </Clause>
      <Clause title="문의">
        <p>
          <Mail email={CONTACT_EMAIL} /> · 개인정보에 관해서는{" "}
          <Link href="/privacy" className={LINK}>
            개인정보처리방침
          </Link>
          을 봐 주세요.
        </p>
      </Clause>
    </>
  );
}

function English() {
  return (
    <>
      <Clause title="The service">
        <p>
          LOL.AIR is a desktop companion app for League of Legends, together with its website and
          summoner search server. All of it is provided free of charge.
        </p>
      </Clause>
      <Clause title="Provided as is">
        <p>
          LOL.AIR is provided &quot;as is&quot;, without warranty of any kind, including any
          warranty that it will always work or be free of errors.
        </p>
      </Clause>
      <Clause title="Relationship with Riot Games">
        <p>{DISCLAIMER_EN}</p>
      </Clause>
      <Clause title="Your responsibilities">
        <Bullets
          items={[
            <>
              When using LOL.AIR you must still follow the{" "}
              <a href={RIOT_TERMS_URL} className={LINK}>
                Riot Games Terms of Service
              </a>{" "}
              and policies.
            </>,
            "LOL.AIR has no features that give an in-game advantage, and it does not read or modify game memory. It only uses League client features and APIs that Riot Games makes available.",
          ]}
        />
      </Clause>
      <Clause title="Changes and discontinuation">
        <p>
          Features may change or be removed, and the service may be discontinued without notice.
          Some features may stop working if Riot Games changes its policies or APIs.
        </p>
      </Clause>
      <Clause title="Source code">
        <p>
          The source code of LOL.AIR is published on GitHub under the{" "}
          <a href={LICENSE_URL} className={LINK}>
            MIT License
          </a>
          .
        </p>
      </Clause>
      <Clause title="Limitation of liability">
        <p>
          To the extent permitted by law, LOL.AIR and its author are not liable for any damages
          arising from the use of, or inability to use, the service.
        </p>
      </Clause>
      <Clause title="Changes to these terms">
        <p>
          If these terms change, the changes and the new effective date will be posted on this page.
        </p>
      </Clause>
      <Clause title="Contact">
        <p>
          <Mail email={CONTACT_EMAIL} /> · For personal information, see the{" "}
          <Link href="/privacy" className={LINK}>
            Privacy Policy
          </Link>
          .
        </p>
      </Clause>
    </>
  );
}

export default function TermsPage() {
  return (
    <LegalPage
      titleKo="이용약관"
      titleEn="Terms of Service"
      effectiveKo={EFFECTIVE_DATE.ko}
      effectiveEn={EFFECTIVE_DATE.en}
      ko={<Korean />}
      en={<English />}
    />
  );
}
