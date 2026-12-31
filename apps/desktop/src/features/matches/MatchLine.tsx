import type { MatchSummary } from "@lol-air/shared";
import { RemoteImage } from "../../components/RemoteImage";
import { RuneIcon } from "../../components/RuneIcon";
import { championIconUrl } from "../../lib/cdragon";
import { formatDuration, relativeTime } from "../../lib/time";
import { ItemSlots } from "./ItemSlots";
import { RESULT_LABEL } from "./result";
import { kdaTone } from "./summary";
import { RESULT_TONE } from "./tone";

interface MatchLineProps {
  match: MatchSummary;
  /** 전적 화면에서 펼친 줄. 홈처럼 펼치지 않는 곳은 undefined (aria-expanded 없음) */
  expanded?: boolean;
  onClick: () => void;
}

/**
 * 경기 한 줄(56px): 결과·큐·시간 | 얼굴·레벨·스펠·핵심 룬·보조 스타일 | KDA | CS | 아이템 7칸.
 * 전적 화면과 홈 최근 전적이 함께 쓴다.
 */
export function MatchLine({ match, expanded, onClick }: MatchLineProps) {
  const tone = RESULT_TONE[match.result];
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onClick}
      className={`grid h-14 w-full grid-cols-[88px_96px_92px_74px_1fr] items-center gap-3 border-l-[3px] px-3 text-left transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-air-accent motion-reduce:transition-none ${expanded ? "rounded-t-lg" : "rounded-lg"} ${tone.row}`}
    >
      <div className="flex flex-col gap-0.5 text-[11px] leading-tight">
        <span className={`font-semibold ${tone.text}`}>{RESULT_LABEL[match.result]}</span>
        <span className="truncate text-air-text">{match.queueName}</span>
        <span className="text-[10px] text-air-faint">
          {relativeTime(match.createdAt)} · {formatDuration(match.durationSec)}
        </span>
      </div>
      <div className="flex items-center gap-1">
        <span className="relative shrink-0">
          <RemoteImage
            src={championIconUrl(match.championId)}
            alt={match.championName}
            className="size-9 rounded-lg bg-[#14141a]"
          />
          <span className="absolute -right-1 -bottom-1 rounded bg-air-bg px-1 text-[9.5px] leading-tight text-air-muted">
            {match.championLevel}
          </span>
        </span>
        <span className="ml-1 flex flex-col gap-0.5">
          {match.spells.map((spell) => (
            <RuneIcon key={spell.id} rune={spell} className="size-4" square />
          ))}
        </span>
        <span className="flex flex-col gap-0.5">
          {match.keystone && <RuneIcon rune={match.keystone} className="size-4 bg-[#14141a]" />}
          {match.subStyle && <RuneIcon rune={match.subStyle} className="size-4" />}
        </span>
      </div>
      <div className="flex flex-col text-[12px] leading-tight">
        <span className="font-semibold whitespace-nowrap text-air-text tabular-nums">
          {match.kills} / <span className="text-air-loss">{match.deaths}</span> / {match.assists}
        </span>
        <span className={`text-[10.5px] ${kdaTone(match.kda) || "text-air-muted"}`}>
          {match.kda === "Perfect" ? "Perfect" : `${match.kda} : 1`}
        </span>
      </div>
      <span className="text-[11px] whitespace-nowrap text-air-muted tabular-nums">
        CS {match.cs} ({match.csPerMinute.toFixed(1)})
      </span>
      <div className="justify-self-end">
        <ItemSlots items={match.items} />
      </div>
    </button>
  );
}
