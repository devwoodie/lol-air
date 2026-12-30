import type { QueueRank } from "@lol-air/shared";
import { useId } from "react";
import { RemoteImage } from "../../components/RemoteImage";
import { rankedEmblemUrl } from "../../lib/cdragon";
import { formatTier, tierName, winRate } from "./rank";

interface RankCardProps {
  title: string;
  /** 큐 정보가 없으면 null (배치 전과 같게 보여 준다) */
  rank: QueueRank | null;
}

export function RankCard({ title, rank }: RankCardProps) {
  const titleId = useId();
  const tier = rank?.tier ?? null;
  const wins = rank?.wins ?? 0;
  const losses = rank?.losses ?? 0;
  const rate = winRate(wins, losses);

  return (
    <section aria-labelledby={titleId} className="rounded-xl bg-air-surface p-3">
      <h2 id={titleId} className="text-[11px] text-air-muted">
        {title}
      </h2>
      <div className="mt-2 flex items-center gap-2.5">
        {tier ? (
          <RemoteImage
            src={rankedEmblemUrl(tier)}
            alt={`${tierName(tier)} 엠블럼`}
            className="size-9 object-contain"
          />
        ) : (
          <div aria-hidden="true" className="size-9 shrink-0 rounded-lg bg-air-surface-2" />
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-air-text">
            {formatTier(tier, rank?.division ?? null)}
          </p>
          {tier && <p className="text-xs text-air-muted">{rank?.leaguePoints} LP</p>}
        </div>
      </div>
      {rate !== null && (
        <p className="mt-2 text-[11px] text-air-muted">
          {wins}승 {losses}패 ·{" "}
          <span className={rate >= 50 ? "text-air-win" : "text-air-loss"}>{rate}%</span>
        </p>
      )}
    </section>
  );
}
