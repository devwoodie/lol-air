import { Hexagon } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";
import { NotConnectedState } from "../connection/NotConnectedState";
import { useConnectionStore } from "../connection/store";
import { RecommendedRunesCard } from "./RecommendedRunesCard";
import { useChampSelect } from "./useChampSelect";

function RunesContent() {
  const { data: view } = useChampSelect();
  if (view?.active) return <RecommendedRunesCard view={view} detailed />;
  return (
    <EmptyState
      icon={Hexagon}
      title="추천 룬"
      description="챔피언 선택이 시작되면 추천 룬이 여기 나와요"
      preparing={false}
    />
  );
}

export function RunesPage() {
  const connected = useConnectionStore((state) => state.status === "connected");
  return (
    <PageLayout title="룬">
      {connected ? <RunesContent /> : <NotConnectedState icon={Hexagon} />}
    </PageLayout>
  );
}
