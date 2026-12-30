import { GhostLine, PlaceholderCard } from "../../components/PlaceholderCard";

const ROWS = [0, 1, 2];

/** 최근 전적 자리. 4단계에서 채운다. */
export function RecentMatchesCard({ className = "" }: { className?: string }) {
  return (
    <PlaceholderCard title="최근 전적" className={className}>
      <ul className="flex flex-col gap-2">
        {ROWS.map((row) => (
          <li key={row} className="flex items-center gap-3 rounded-lg bg-air-bg/40 p-2">
            <div aria-hidden="true" className="size-7 shrink-0 rounded-md bg-air-surface-2" />
            <div className="flex flex-1 flex-col gap-1.5">
              <GhostLine className="w-24" />
              <GhostLine className="w-40" />
            </div>
            <GhostLine className="w-12" />
          </li>
        ))}
      </ul>
    </PlaceholderCard>
  );
}
