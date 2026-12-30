import type { Summoner } from "@lol-air/shared";
import { RemoteImage } from "../../components/RemoteImage";
import { profileIconUrl } from "../../lib/cdragon";

export function ProfileCard({ summoner }: { summoner: Summoner }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-air-surface p-3">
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
        <p className="mt-0.5 text-[11px] text-air-muted">레벨 {summoner.summonerLevel}</p>
      </div>
    </div>
  );
}
