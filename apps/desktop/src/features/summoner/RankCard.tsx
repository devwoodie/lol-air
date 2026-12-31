import type { QueueRank } from "@lol-air/shared";
import { useId } from "react";
import { RemoteImage } from "../../components/RemoteImage";
import { rankedEmblemUrl } from "../../lib/cdragon";
import { UNRANKED_LABEL, formatTier, tierName, winRate } from "./rank";

interface RankCardProps {
  title: string;
  /** 큐 정보가 없으면 null (언랭크와 같게 보여 준다) */
  rank: QueueRank | null;
  /** LP 숫자를 대표 색으로 (홈의 솔로 랭크) */
  accentLp?: boolean;
}

/** 솔로·자유 랭크 카드. 언랭크도 같은 모양(엠블럼 + 티어 + LP·승패 한 줄). 같은 격자 줄이라 높이가 같다. */
export function RankCard({ title, rank, accentLp = false }: RankCardProps) {
  const titleId = useId();
  const tier = rank?.tier ?? null;
  const wins = rank?.wins ?? 0;
  const losses = rank?.losses ?? 0;
  const rate = winRate(wins, losses);

  return (
    <section aria-labelledby={titleId} className="flex flex-col rounded-xl bg-air-surface p-3">
      <h2 id={titleId} className="text-[11px] text-air-muted">
        {title}
      </h2>
      {/* 홈 높이를 줄이려고 엠블럼 옆 두 줄로: 티어 / LP · 승패 승률 */}
      <div className="mt-1 flex items-center gap-2.5">
        <RemoteImage
          src={rankedEmblemUrl(tier)}
          alt={`${tier ? tierName(tier) : UNRANKED_LABEL} 엠블럼`}
          className="size-10 object-contain"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-air-text">
            {formatTier(tier, rank?.division ?? null)}
          </p>
          <p className="truncate text-[11px] text-air-muted">
            {tier ? (
              <>
                <span className={accentLp ? "font-semibold text-air-accent" : ""}>
                  {rank?.leaguePoints ?? 0} LP
                </span>
                {rate !== null && (
                  <>
                    {" "}
                    · {wins}승 {losses}패{" "}
                    <span className={rate >= 50 ? "text-air-win" : "text-air-loss"}>{rate}%</span>
                  </>
                )}
              </>
            ) : (
              <span className="text-air-faint">이번 시즌 기록이 없어요</span>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
