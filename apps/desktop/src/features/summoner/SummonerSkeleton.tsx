const BLOCK = "rounded bg-air-surface-2";

function RankCardSkeleton() {
  return (
    <div className="rounded-xl bg-air-surface p-3">
      <div className={`h-2.5 w-12 ${BLOCK}`} />
      <div className="mt-2 flex items-center gap-2.5">
        <div className="size-9 rounded-lg bg-air-surface-2" />
        <div className="flex flex-col gap-1.5">
          <div className={`h-3 w-16 ${BLOCK}`} />
          <div className={`h-2.5 w-10 ${BLOCK}`} />
        </div>
      </div>
      <div className={`mt-2 h-2.5 w-20 ${BLOCK}`} />
    </div>
  );
}

/** 프로필·랭크 카드와 같은 모양의 자리 표시 */
export function SummonerSkeleton() {
  return (
    <div
      role="status"
      aria-label="소환사 정보를 불러오는 중"
      className="flex w-full max-w-sm animate-pulse flex-col gap-2 motion-reduce:animate-none"
    >
      <div className="flex items-center gap-3 rounded-xl bg-air-surface p-3">
        <div className="size-10 rounded-lg bg-air-surface-2" />
        <div className="flex flex-col gap-1.5">
          <div className={`h-3 w-28 ${BLOCK}`} />
          <div className={`h-2.5 w-14 ${BLOCK}`} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <RankCardSkeleton />
        <RankCardSkeleton />
      </div>
    </div>
  );
}
