import { History, House, Search, Settings, Swords, Zap } from "lucide-react";
import { HOME_SCREENSHOT } from "../../lib/screens";
import { ScaleToFit } from "./ScaleToFit";

/** 미리보기를 그리는 폭. 칸이 이보다 좁으면(휴대폰) 비율 그대로 줄인다 */
const PREVIEW_WIDTH = 480;

const MATCHES = [
  { result: "승리", tone: "win", queue: "솔로 랭크", kda: "9 / 2 / 11", cs: "CS 231" },
  { result: "패배", tone: "loss", queue: "솔로 랭크", kda: "4 / 6 / 5", cs: "CS 198" },
  { result: "승리", tone: "win", queue: "자유 랭크", kda: "7 / 1 / 8", cs: "CS 244" },
] as const;

function Toggle({ label, on }: { label: string; on: boolean }) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-[10px] text-air-text">{label}</span>
      <span
        className={`relative h-2.5 w-4.5 rounded-full ${on ? "bg-air-accent" : "bg-air-surface-2"}`}
      >
        <span
          className={`absolute top-0.5 size-1.5 rounded-full ${on ? "right-0.5 bg-air-on-accent" : "left-0.5 bg-air-faint"}`}
        />
      </span>
    </div>
  );
}

/** 앱 홈 화면을 작게 흉내 낸 그림 (가짜 이름). 캡처가 생기면 lib/screens.ts 로 바꾼다 */
export function AppPreview({
  label = "LOL.AIR 홈 화면 미리보기: 내 정보, 빠른 설정, 최근 전적",
}: {
  label?: string;
}) {
  if (HOME_SCREENSHOT) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- 정적 캡처 한 장
      <img
        src={HOME_SCREENSHOT}
        alt="LOL.AIR 홈 화면"
        className="h-auto w-full max-w-full rounded-xl shadow-2xl shadow-black/40"
      />
    );
  }
  return (
    <ScaleToFit width={PREVIEW_WIDTH}>
      <div
        role="img"
        aria-label={label}
        className="w-full overflow-hidden rounded-xl bg-air-bg shadow-2xl ring-1 shadow-black/40 ring-white/5"
      >
        <div aria-hidden="true" className="flex h-5 items-center gap-1 bg-air-side px-2">
          <span className="size-1.5 rounded-full bg-[#ff5f57]" />
          <span className="size-1.5 rounded-full bg-[#febc2e]" />
          <span className="size-1.5 rounded-full bg-[#28c840]" />
        </div>
        <div aria-hidden="true" className="flex">
          <div className="flex w-7 flex-col items-center gap-2 bg-air-side py-2 text-air-faint">
            <House className="size-3 text-air-accent" />
            <Search className="size-3" />
            <Swords className="size-3" />
            <History className="size-3" />
            <Settings className="mt-6 size-3" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2 p-2.5">
            <div className="flex items-center gap-1 text-[10px] font-semibold">
              <House className="size-2.5 text-air-accent" /> 홈
            </div>
            <div className="grid grid-cols-[3fr_2fr] gap-1.5">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 rounded-lg bg-air-surface bg-[radial-gradient(140%_140%_at_0%_0%,rgb(180_236_247/0.06),transparent_55%)] p-2">
                  <span className="size-6 rounded-md bg-gradient-to-br from-[#3b4a6b] to-[#1f2433]" />
                  <div>
                    <p className="text-[10px] font-semibold">
                      바람의검객 <span className="font-normal text-air-muted">#KR1</span>
                    </p>
                    <span className="rounded bg-air-accent px-1 text-[8px] font-semibold text-air-on-accent">
                      레벨 287
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    ["솔로 랭크", "에메랄드 II", "54 LP · 120승 98패"],
                    ["자유 랭크", "플래티넘 I", "12 LP · 30승 25패"],
                  ].map(([title, tier, sub], index) => (
                    <div key={title} className="rounded-lg bg-air-surface p-2">
                      <p className="text-[8px] text-air-muted">{title}</p>
                      <p className="mt-0.5 text-[10px] font-semibold">{tier}</p>
                      <p
                        className={`text-[8px] ${index === 0 ? "text-air-accent" : "text-air-muted"}`}
                      >
                        {sub}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-lg bg-air-surface p-2">
                <p className="mb-0.5 flex items-center gap-1 text-[8px] text-air-muted">
                  <Zap className="size-2 text-air-accent" /> 빠른 설정
                </p>
                <Toggle label="자동 수락" on />
                <Toggle label="게임 잡힘 알림" on />
                <Toggle label="룬 자동 적용" on />
              </div>
            </div>
            <div className="flex flex-col gap-1 rounded-lg bg-air-surface p-2">
              <p className="text-[8px] text-air-muted">
                최근 전적 <span className="text-air-faint">20판 12승 8패</span>{" "}
                <span className="font-semibold text-air-accent">60%</span>
              </p>
              {MATCHES.map((match, index) => (
                <div
                  key={index}
                  className={`flex items-center gap-2 rounded-md border-l-2 px-1.5 py-1 text-[9px] ${
                    match.tone === "win"
                      ? "border-air-win bg-air-win-bg"
                      : "border-air-loss bg-air-loss-bg"
                  }`}
                >
                  <span
                    className={`w-6 font-semibold ${match.tone === "win" ? "text-air-win" : "text-air-loss"}`}
                  >
                    {match.result}
                  </span>
                  <span className="w-12 text-air-muted">{match.queue}</span>
                  <span className="size-3.5 rounded bg-air-surface-2" />
                  <span className="font-semibold">{match.kda}</span>
                  <span className="hidden text-air-muted sm:inline">{match.cs}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </ScaleToFit>
  );
}
