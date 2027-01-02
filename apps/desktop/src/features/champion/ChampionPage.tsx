import type { ChampSelectView } from "@lol-air/shared";
import { Swords } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";
import { RemoteImage } from "../../components/RemoteImage";
import { Tabs } from "../../components/Tabs";
import { championIconUrl } from "../../lib/cdragon";
import { positionLabel } from "../runes/position";
import { ItemsTab } from "./ItemsTab";
import { championRecordLabel } from "./championRecord";
import { useChampionDetails, useChampionRecord } from "./queries";
import { RunesTab } from "./RunesTab";
import { SkillsTab } from "./SkillsTab";
import { useSelectedChampionStore } from "./store";

type ChampionTab = "build" | "skills";

const ARAM_LABELS = { howlingAbyss: "칼바람 나락", mayhem: "아수라장" } as const;

const TABS: readonly { value: ChampionTab; label: string }[] = [
  { value: "build", label: "룬·아이템" },
  { value: "skills", label: "스킬" },
];

/** 머리글 오른쪽 상태 */
function statusLabel(ended: boolean, phase: string | null): string | null {
  if (!ended) return "챔피언 선택 중";
  if (phase === "InProgress" || phase === "Reconnect") return "게임 중";
  if (phase === "WaitingForStats" || phase === "PreEndOfGame" || phase === "EndOfGame") {
    return "게임 끝";
  }
  return null;
}

interface ChampionScreenProps {
  view: ChampSelectView;
  championId: number;
  ended: boolean;
  phase: string | null;
}

function ChampionScreen({ view, championId, ended, phase }: ChampionScreenProps) {
  // 기본은 룬·아이템(게임이 시작돼도 같은 탭). 기억하지 않는다
  const [tab, setTab] = useState<ChampionTab>("build");
  const { data: details } = useChampionDetails(championId);
  const { data: record } = useChampionRecord(championId, view.map);
  const name = view.championName ?? details?.name ?? "";
  // 칼바람·아수라장은 포지션이 없어서 그 자리에 이름
  const badge = view.map === "summonersRift" ? positionLabel(view.position) : ARAM_LABELS[view.map];
  const status = statusLabel(ended, phase);

  return (
    <div className="flex h-full flex-col gap-3 px-4 py-3">
      <section aria-label="선택 챔피언" className="flex shrink-0 items-center gap-2.5">
        <RemoteImage
          src={details?.iconUrl ?? championIconUrl(championId)}
          alt=""
          className="size-9 rounded-lg bg-[#14141a]"
        />
        <div className="flex min-w-0 items-baseline gap-2">
          <h1 className="text-[15px] font-semibold text-air-text">{name}</h1>
          {details?.title && <p className="truncate text-xs text-air-muted">{details.title}</p>}
          {badge && (
            <span className="self-center rounded-full bg-air-accent/15 px-1.5 py-[3px] text-[10px] leading-none font-medium text-air-accent">
              {badge}
            </span>
          )}
          {record && (
            <span
              data-testid="champion-record"
              className="self-center truncate text-[11px] text-air-faint tabular-nums"
            >
              {championRecordLabel(record)}
            </span>
          )}
        </div>
        {status && <span className="ml-auto text-[11.5px] text-air-muted">{status}</span>}
      </section>
      <Tabs label="선택 챔피언 보기" tabs={TABS} value={tab} onChange={setTab}>
        {tab === "build" && (
          // 960x640 고정 창에서 스크롤 없이: 왼쪽 룬(약 60%) · 오른쪽 아이템(약 40%, 넘치면 이 열만 스크롤)
          <div className="grid h-full min-h-0 grid-cols-[62fr_38fr] gap-4">
            <section aria-label="룬" className="min-w-0">
              <RunesTab view={view} ended={ended} />
            </section>
            <section aria-label="아이템" className="min-h-0 min-w-0 overflow-y-auto pr-1">
              <ItemsTab championId={championId} position={view.position} map={view.map} />
            </section>
          </div>
        )}
        {tab === "skills" && (
          <div className="h-full overflow-y-auto pr-1">
            <SkillsTab championId={championId} />
          </div>
        )}
      </Tabs>
    </div>
  );
}

/** 선택 챔피언: 챔피언 선택 중 고른 챔피언의 룬·아이템·스킬. 선택이 끝나도 마지막 챔피언으로 남는다 */
export function ChampionPage() {
  const { view, ended, phase } = useSelectedChampionStore();
  if (!view || view.championId === null) {
    return (
      <PageLayout title="선택 챔피언" icon={Swords}>
        <EmptyState icon={Swords} title="챔피언을 고르면 열려요" preparing={false} />
      </PageLayout>
    );
  }
  // 챔피언이 바뀌면 기본 탭부터 다시
  return (
    <ChampionScreen
      key={view.championId}
      view={view}
      championId={view.championId}
      ended={ended}
      phase={phase}
    />
  );
}
