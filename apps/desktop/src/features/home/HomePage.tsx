import { PageLayout } from "../../components/PageLayout";
import { ReadyCheckBanner } from "../matchmaking/ReadyCheckBanner";
import { RecommendedRunesCard } from "../runes/RecommendedRunesCard";
import { useChampSelect } from "../runes/useChampSelect";
import { useConnectionStore } from "../connection/store";
import { WaitingScreen } from "../connection/WaitingScreen";
import { SummonerView } from "../summoner/SummonerView";
import { QuickSettingsCard } from "./QuickSettingsCard";
import { RecentMatchesCard } from "./RecentMatchesCard";

/** 홈: 연결 전에는 대기 화면, 연결되면 [내 정보 | 빠른 설정] / [최근 전적] */
export function HomePage() {
  const connected = useConnectionStore((state) => state.status === "connected");
  const { data: champSelect } = useChampSelect();

  if (!connected) {
    return (
      <div className="flex h-full items-center justify-center p-5">
        <WaitingScreen />
      </div>
    );
  }

  return (
    <PageLayout title="홈">
      <ReadyCheckBanner />
      <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-3">
        {champSelect?.active && <RecommendedRunesCard view={champSelect} className="col-span-2" />}
        <SummonerView />
        <QuickSettingsCard />
        <RecentMatchesCard className="col-span-2" />
      </div>
    </PageLayout>
  );
}
