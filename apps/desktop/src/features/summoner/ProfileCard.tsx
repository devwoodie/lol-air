import type { Summoner } from "@lol-air/shared";
import { RemoteImage } from "../../components/RemoteImage";
import { profileIconUrl } from "../../lib/cdragon";

/** 왼쪽 위에서 번지는 아주 옅은 글래시어 빛 */
const SOFT_GLOW =
  "bg-air-surface bg-[radial-gradient(140%_140%_at_0%_0%,color-mix(in_srgb,var(--color-air-accent)_6%,transparent),transparent_55%)]";

/** 대표 색을 연하게 깐 유리: 뒤의 오로라가 비치고, 가장자리와 윗선만 살짝 밝다 */
const GLASS =
  "bg-gradient-to-br from-air-accent/20 to-air-accent/5 shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] ring-1 ring-air-accent/20 ring-inset backdrop-blur-md";

interface ProfileCardProps {
  summoner: Summoner;
  /** 대표 색 유리 바탕 (홈의 내 정보만) */
  glass?: boolean;
}

export function ProfileCard({ summoner, glass = false }: ProfileCardProps) {
  return (
    <div className={`flex items-center gap-3 rounded-xl p-3 ${glass ? GLASS : SOFT_GLOW}`}>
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
          <span
            className={`rounded px-1.5 py-px text-[10px] font-semibold ${glass ? "bg-air-accent/15 text-air-accent" : "bg-air-accent text-air-on-accent"}`}
          >
            레벨 {summoner.summonerLevel}
          </span>
        </p>
      </div>
    </div>
  );
}
