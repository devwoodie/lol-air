import type { MatchDetail, MatchResult, PlayerRow, TeamView } from "@lol-air/shared";
import { useEffect } from "react";
import { RemoteImage } from "../../components/RemoteImage";
import { championIconUrl } from "../../lib/cdragon";
import { searchConfig } from "../../lib/search-config";
import { useNavigationStore } from "../navigation/store";
import { ItemSlots } from "./ItemSlots";
import { RESULT_LABEL } from "./result";
import { playersFromDetail, useKnownPlayersStore, type KnownSource } from "../search/known-players";
import { useMatchDetail } from "./queries";

const NUMBER = new Intl.NumberFormat("ko-KR");

function teamLabel(team: TeamView, teams: TeamView[]): string {
  if (team.players.some((p) => p.me)) return "우리 팀";
  if (teams.some((t) => t.players.some((p) => p.me))) return "상대 팀";
  return team.teamId === 100 ? "블루 팀" : "레드 팀";
}

const HEAD_TONE: Record<MatchResult, string> = {
  win: "text-air-win",
  loss: "text-air-loss",
  remake: "text-air-muted",
};

function DamageBar({ damage, max }: { damage: number; max: number }) {
  const width = max > 0 ? Math.round((damage / max) * 100) : 0;
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-11 text-right tabular-nums">{NUMBER.format(damage)}</span>
      <div
        role="meter"
        aria-label="챔피언 피해량"
        aria-valuenow={damage}
        aria-valuemin={0}
        aria-valuemax={max}
        className="h-1.5 w-14 overflow-hidden rounded-full bg-air-surface-2"
      >
        <div className="h-full rounded-full bg-air-loss/80" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

/**
 * 이름: 검색이 켜져 있고 Riot ID(태그)가 있는 다른 사람이면 누르면 그 소환사로 검색한다.
 * 나(그 화면의 주인)·태그 없는 예전 이름·검색이 꺼진 배포 앱에서는 글자만.
 */
function PlayerName({ player, name }: { player: PlayerRow; name: string }) {
  const openSearch = useNavigationStore((state) => state.openSearch);
  const searchable =
    searchConfig().enabled && !player.me && Boolean(player.tag) && Boolean(player.name);
  if (!searchable) {
    return (
      <span className={`truncate ${player.me ? "font-semibold text-air-text" : "text-air-muted"}`}>
        {name || "-"}
      </span>
    );
  }
  return (
    <button
      type="button"
      title="소환사 검색"
      onClick={() => openSearch(name)}
      className="truncate text-left text-air-muted underline-offset-2 hover:text-air-accent hover:underline focus-visible:outline-2 focus-visible:outline-air-accent"
    >
      {name}
    </button>
  );
}

function Player({ player, maxDamage }: { player: PlayerRow; maxDamage: number }) {
  const name = player.tag ? `${player.name}#${player.tag}` : player.name;
  return (
    <tr aria-current={player.me || undefined} className={player.me ? "bg-air-accent/[0.07]" : ""}>
      <td className="py-1 pr-2 pl-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative shrink-0">
            <RemoteImage
              src={championIconUrl(player.championId)}
              alt={player.championName}
              className="size-6 rounded-md bg-[#14141a]"
            />
            <span className="absolute -right-1 -bottom-1 rounded bg-air-bg px-0.5 text-[9px] leading-tight text-air-muted">
              {player.championLevel}
            </span>
          </span>
          <PlayerName player={player} name={name} />
        </div>
      </td>
      <td className="px-1 py-1 whitespace-nowrap tabular-nums">
        {player.kills} / {player.deaths} / {player.assists}
        <span className="ml-1 text-[10px] text-air-faint">{player.kda}</span>
      </td>
      <td className="px-1 py-1">
        <DamageBar damage={player.damage} max={maxDamage} />
      </td>
      <td className="px-1 py-1 text-right tabular-nums">{NUMBER.format(player.gold)}</td>
      <td className="px-1 py-1 text-right tabular-nums">{player.cs}</td>
      <td className="px-1 py-1 text-right tabular-nums">{player.visionScore}</td>
      <td className="py-1 pr-2 pl-2">
        <ItemSlots items={player.items} size="size-[18px]" />
      </td>
    </tr>
  );
}

function TeamTable({
  team,
  teams,
  maxDamage,
}: {
  team: TeamView;
  teams: TeamView[];
  maxDamage: number;
}) {
  const label = `${teamLabel(team, teams)} · ${RESULT_LABEL[team.result]}`;
  return (
    <table aria-label={label} className="w-full table-fixed text-[11px] text-air-muted">
      <colgroup>
        <col />
        <col className="w-[92px]" />
        <col className="w-[112px]" />
        <col className="w-[52px]" />
        <col className="w-[36px]" />
        <col className="w-[34px]" />
        <col className="w-[148px]" />
      </colgroup>
      <thead>
        <tr className="text-[10px] text-air-faint">
          <th scope="col" className={`py-1 pl-2 text-left font-semibold ${HEAD_TONE[team.result]}`}>
            {label}
          </th>
          <th scope="col" className="px-1 text-left font-normal">
            KDA
          </th>
          <th scope="col" className="px-1 text-left font-normal">
            피해량
          </th>
          <th scope="col" className="px-1 text-right font-normal">
            골드
          </th>
          <th scope="col" className="px-1 text-right font-normal">
            CS
          </th>
          <th scope="col" className="px-1 text-right font-normal">
            시야
          </th>
          <th scope="col" className="pl-2 text-left font-normal">
            아이템
          </th>
        </tr>
      </thead>
      <tbody>
        {team.players.map((player, index) => (
          <Player key={`${player.championId}-${index}`} player={player} maxDamage={maxDamage} />
        ))}
      </tbody>
    </table>
  );
}

interface MatchDetailContentProps {
  detail: MatchDetail | undefined;
  isError: boolean;
  isPending: boolean;
}

/** 상세 표 두 개와 불러오는 중·오류 (내 전적·검색이 함께 쓴다) */
export function MatchDetailContent({ detail, isError, isPending }: MatchDetailContentProps) {
  return (
    <section
      aria-label="경기 상세"
      className="flex flex-col gap-2 rounded-b-lg bg-air-surface/60 px-1 py-2"
    >
      {isError && <p className="px-2 text-[11px] text-air-muted">경기 상세를 불러오지 못했어요</p>}
      {isPending && !isError && (
        <p className="px-2 text-[11px] text-air-faint">불러오는 중이에요</p>
      )}
      {detail?.teams.map((team) => (
        <TeamTable
          key={team.teamId}
          team={team}
          teams={detail.teams}
          maxDamage={detail.maxDamage}
        />
      ))}
    </section>
  );
}

/** 상세가 오면 그 사람들을 추천용으로 기억한다 */
export function useRememberDetailPlayers(detail: MatchDetail | undefined, source: KnownSource) {
  useEffect(() => {
    if (!detail) return;
    useKnownPlayersStore.getState().remember(
      playersFromDetail(
        detail.teams.flatMap((team) => team.players),
        source,
      ),
    );
  }, [detail, source]);
}

/** 내 전적(LCU) 경기 상세 */
export function MatchDetailView({ gameId }: { gameId: number }) {
  const { data, isError, isPending } = useMatchDetail(gameId);
  useRememberDetailPlayers(data, "played");
  return <MatchDetailContent detail={data} isError={isError} isPending={isPending} />;
}
