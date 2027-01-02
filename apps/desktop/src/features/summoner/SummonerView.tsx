import { RotateCw } from "lucide-react";
import { ProfileCard } from "./ProfileCard";
import { RankCard } from "./RankCard";
import { SummonerSkeleton } from "./SummonerSkeleton";
import { useCurrentSummoner, useRankedStats } from "./queries";

/** 연결됨 화면: 프로필 카드 + 솔로·자유 랭크 카드 */
export function SummonerView() {
  const summoner = useCurrentSummoner();
  const ranked = useRankedStats();

  if (summoner.isError || ranked.isError) {
    return (
      <div className="flex flex-col items-center gap-2 text-center">
        <p className="text-xs text-air-muted">소환사 정보를 불러오지 못했어요</p>
        <button
          type="button"
          onClick={() => {
            void summoner.refetch();
            void ranked.refetch();
          }}
          className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-air-text hover:bg-air-surface-2 focus-visible:outline-2 focus-visible:outline-air-accent"
        >
          <RotateCw className="size-3" aria-hidden />
          다시 시도
        </button>
      </div>
    );
  }

  if (!summoner.data || !ranked.data) return <SummonerSkeleton />;

  return (
    <div className="flex w-full flex-col gap-2">
      <ProfileCard summoner={summoner.data} glass />
      <div className="grid grid-cols-2 gap-2">
        <RankCard title="솔로 랭크" rank={ranked.data.solo} accentLp />
        <RankCard title="자유 랭크" rank={ranked.data.flex} />
      </div>
    </div>
  );
}
