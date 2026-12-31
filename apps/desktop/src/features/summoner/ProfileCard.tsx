import type { Summoner } from "@lol-air/shared";
import { RemoteImage } from "../../components/RemoteImage";
import { profileIconUrl } from "../../lib/cdragon";

export function ProfileCard({ summoner }: { summoner: Summoner }) {
  return (
    // 왼쪽 위에서 번지는 아주 옅은 글래시어 빛 (카드 전체를 칠하지 않는다)
    <div className="flex items-center gap-3 rounded-xl bg-air-surface bg-[radial-gradient(140%_140%_at_0%_0%,color-mix(in_srgb,var(--color-air-accent)_6%,transparent),transparent_55%)] p-3">
      <RemoteImage
        src={profileIconUrl(summoner.profileIconId)}
        alt="프로필 아이콘"
        className="size-10 rounded-lg"
        fallbackTestId="profile-icon-fallback"
      />
      <div className="min-w-0">
        <p className="truncate text-sm">
          <span className="font-semibold text-air-text">{summoner.gameName}</span>{" "}
          <span className="text-air-muted">#{summoner.tagLine}</span>
        </p>
        <p className="mt-1">
          <span className="rounded bg-air-accent px-1.5 py-px text-[10px] font-semibold text-air-on-accent">
            레벨 {summoner.summonerLevel}
          </span>
        </p>
      </div>
    </div>
  );
}
