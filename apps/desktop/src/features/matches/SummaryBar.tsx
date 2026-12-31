import type { MatchSummary } from "@lol-air/shared";
import { RemoteImage } from "../../components/RemoteImage";
import { championIconUrl } from "../../lib/cdragon";
import { kdaTone, summarize } from "./summary";

/** 위 요약 한 줄: N승 N패 승률, 많이 한 챔피언 3명, KDA 평균 */
export function SummaryBar({ matches }: { matches: MatchSummary[] }) {
  const summary = summarize(matches);
  if (!summary) return null;
  return (
    <section
      aria-label="최근 전적 요약"
      className="flex items-center gap-4 rounded-lg bg-air-surface px-3 py-2 text-[11px] text-air-muted"
    >
      <span>
        최근 {summary.games}판{" "}
        <b className="font-semibold text-air-text">
          {summary.wins}승 {summary.losses}패
        </b>{" "}
        <span className="font-semibold text-air-accent">{summary.winRate}%</span>
      </span>
      <ul aria-label="많이 한 챔피언" className="flex items-center gap-3">
        {summary.champions.map((champion) => (
          <li key={champion.championId} className="flex items-center gap-1.5">
            <RemoteImage
              src={championIconUrl(champion.championId)}
              alt={champion.championName}
              className="size-5 rounded-full bg-[#14141a]"
            />
            <span>
              {champion.games}판 <span className="text-air-faint">{champion.winRate}%</span>
            </span>
          </li>
        ))}
      </ul>
      <span className="ml-auto">
        KDA{" "}
        <b className={`font-semibold ${kdaTone(summary.kda) || "text-air-text"}`}>{summary.kda}</b>
      </span>
    </section>
  );
}
