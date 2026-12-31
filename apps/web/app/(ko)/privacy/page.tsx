import type { Metadata } from "next";
import { Bullets, Clause, LegalPage, Mail } from "../../_components/LegalPage";
import { CONTACT_EMAIL, EFFECTIVE_DATE } from "../../../lib/legal";

export const metadata: Metadata = {
  alternates: { canonical: "/privacy" },
  title: "개인정보처리방침 · Privacy Policy — LOL.AIR",
  description: "LOL.AIR 가 다루는 정보와 저장 위치, 외부 서비스, 문의 방법",
};

const VERCEL_PRIVACY = "https://vercel.com/legal/privacy-policy";

function Path({ children }: { children: string }) {
  return (
    <code className="rounded bg-air-surface px-1 py-0.5 text-[12.5px] text-air-text [overflow-wrap:anywhere]">
      {children}
    </code>
  );
}

const DATA_PATHS = {
  mac: [
    "~/Library/Application Support/com.devwoodie.lolair",
    "~/Library/WebKit/com.devwoodie.lolair",
  ],
  windows: ["%APPDATA%\\com.devwoodie.lolair", "%LOCALAPPDATA%\\com.devwoodie.lolair"],
};

function Korean() {
  return (
    <>
      <Clause title="한눈에">
        <p>
          LOL.AIR는 회원 가입이나 로그인이 없어요. Riot 계정 아이디·비밀번호 같은 로그인 정보를 받지
          않고, 이름·이메일 같은 개인정보를 모으지 않아요.
        </p>
      </Clause>
      <Clause title="데스크톱 앱이 쓰는 정보">
        <p>
          앱은 내 PC에서 실행 중인 롤 클라이언트가 제공하는 정보(소환사 이름·레벨·랭크, 최근 전적,
          매칭 수락 창과 챔피언 선택 상태)를 읽어 화면과 자동 기능(자동 수락, 룬·점멸 위치 적용)에
          써요. 이 정보는 PC 안에서만 쓰고 LOL.AIR 서버로 보내지 않아요.
        </p>
      </Clause>
      <Clause title="PC에 저장되는 것과 지우는 방법">
        <p>
          앱 설정, 소환사 검색의 최근 검색과 추천에 쓰는 소환사 이름, 검색한 경기 기록 캐시는 내
          PC에만 저장돼요.
        </p>
        <p>앱을 삭제한 뒤 아래 폴더를 지우면 모두 사라져요.</p>
        <Bullets
          items={[
            <>
              Mac: <Path>{DATA_PATHS.mac[0]}</Path>, <Path>{DATA_PATHS.mac[1]}</Path>
            </>,
            <>
              Windows: <Path>{DATA_PATHS.windows[0]}</Path>, <Path>{DATA_PATHS.windows[1]}</Path>
            </>,
          ]}
        />
      </Clause>
      <Clause title="소환사 검색">
        <p>
          검색창에 입력한 Riot ID(이름#태그)와 그 결과는 LOL.AIR 검색 서버(Vercel)를 거쳐 Riot Games
          API로 요청돼요. 검색 서버는 검색어와 결과를 데이터베이스에 저장하지 않아요.
        </p>
        <Bullets
          items={[
            "같은 요청을 줄이려고 공개 게임 데이터 응답을 CDN에 잠시 보관해요(소환사·랭크와 경기 목록은 몇 분, 끝난 경기 기록은 최대 1년).",
            "과도한 요청을 막으려고 IP 주소별 요청 횟수를 서버 메모리에서 잠시 세요. 이 값은 저장하지 않아요.",
            "소환사 검색은 Riot Games의 정식 API 키 승인 뒤 배포 앱에서 켜져요.",
          ]}
        />
      </Clause>
      <Clause title="호스팅 업체">
        <p>
          소개 페이지와 검색 서버는 Vercel에서 운영돼요. Vercel은 서비스를 운영하려고 IP 주소·요청
          시각 같은 일반적인 접속 기록을 남길 수 있어요(
          <a href={VERCEL_PRIVACY} className="text-air-accent underline-offset-2 hover:underline">
            Vercel 개인정보처리방침
          </a>
          ).
        </p>
      </Clause>
      <Clause title="쿠키와 분석 도구">
        <p>소개 페이지는 쿠키와 방문 분석 도구를 쓰지 않아요.</p>
      </Clause>
      <Clause title="앱이 연결하는 외부 서비스">
        <Bullets
          items={[
            "Riot Games API: 소환사 검색 때만, LOL.AIR 검색 서버를 거쳐요.",
            "GitHub: 업데이트 확인과 내려받기, 업데이트 내역.",
            "CommunityDragon·Data Dragon: 챔피언·아이템·룬 이미지와 게임 데이터, 최신 패치 버전.",
          ]}
        />
        <p>이 서비스들에도 일반적인 접속 기록(IP 주소 등)이 남을 수 있어요.</p>
      </Clause>
      <Clause title="만 14세 미만 아동">
        <p>
          LOL.AIR는 개인정보를 모으지 않으므로 만 14세 미만 아동의 개인정보도 따로 수집하지 않아요.
        </p>
      </Clause>
      <Clause title="바뀌는 경우">
        <p>이 방침이 바뀌면 이 페이지에 바뀐 내용과 시행일을 알려요.</p>
      </Clause>
      <Clause title="문의">
        <p>
          개인정보에 관한 문의는 <Mail email={CONTACT_EMAIL} />로 보내 주세요.
        </p>
      </Clause>
    </>
  );
}

function English() {
  return (
    <>
      <Clause title="Summary">
        <p>
          LOL.AIR has no sign-up or login. It never asks for your Riot account username or password,
          and it does not collect personal information such as your name or email address.
        </p>
      </Clause>
      <Clause title="Information the desktop app uses">
        <p>
          The app reads information provided by the League of Legends client running on your PC
          (summoner name, level and rank, recent matches, the ready-check and champion-select state)
          and uses it for its screens and automatic features (auto-accept, applying runes and the
          Flash key). This information is used only on your PC and is not sent to LOL.AIR servers.
        </p>
      </Clause>
      <Clause title="What is stored on your PC and how to delete it">
        <p>
          App settings, recent summoner searches and the summoner names used for search suggestions,
          and a cache of matches you looked up are stored only on your PC.
        </p>
        <p>Uninstall the app and delete the folders below to remove everything.</p>
        <Bullets
          items={[
            <>
              macOS: <Path>{DATA_PATHS.mac[0]}</Path>, <Path>{DATA_PATHS.mac[1]}</Path>
            </>,
            <>
              Windows: <Path>{DATA_PATHS.windows[0]}</Path>, <Path>{DATA_PATHS.windows[1]}</Path>
            </>,
          ]}
        />
      </Clause>
      <Clause title="Summoner search">
        <p>
          The Riot ID (name#tag) you enter and its results are requested from the Riot Games API
          through the LOL.AIR search server (hosted on Vercel). The search server does not store
          search terms or results in a database.
        </p>
        <Bullets
          items={[
            "To reduce repeated requests, public game data responses are kept in a CDN cache for a while (a few minutes for summoner, rank and match lists; up to one year for finished matches).",
            "To prevent abuse, the number of requests per IP address is counted briefly in server memory. This count is not stored.",
            "Summoner search is enabled in the released app only after Riot Games approves a production API key.",
          ]}
        />
      </Clause>
      <Clause title="Hosting provider">
        <p>
          The website and the search server are hosted on Vercel. Vercel may keep standard access
          logs such as IP addresses and request times to operate its service (
          <a href={VERCEL_PRIVACY} className="text-air-accent underline-offset-2 hover:underline">
            Vercel Privacy Policy
          </a>
          ).
        </p>
      </Clause>
      <Clause title="Cookies and analytics">
        <p>The website does not use cookies or visitor analytics tools.</p>
      </Clause>
      <Clause title="External services the app connects to">
        <Bullets
          items={[
            "Riot Games API: only for summoner search, through the LOL.AIR search server.",
            "GitHub: update checks, downloads and release notes.",
            "CommunityDragon and Data Dragon: champion, item and rune images, game data and the latest patch version.",
          ]}
        />
        <p>These services may also keep standard access logs (such as IP addresses).</p>
      </Clause>
      <Clause title="Children under 14">
        <p>LOL.AIR does not collect personal information, including that of children under 14.</p>
      </Clause>
      <Clause title="Changes">
        <p>
          If this policy changes, the changes and the new effective date will be posted on this
          page.
        </p>
      </Clause>
      <Clause title="Contact">
        <p>
          For privacy questions, email <Mail email={CONTACT_EMAIL} />.
        </p>
      </Clause>
    </>
  );
}

export default function PrivacyPage() {
  return (
    <LegalPage
      titleKo="개인정보처리방침"
      titleEn="Privacy Policy"
      effectiveKo={EFFECTIVE_DATE.ko}
      effectiveEn={EFFECTIVE_DATE.en}
      ko={<Korean />}
      en={<English />}
    />
  );
}
