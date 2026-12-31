import { Hexagon } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";
import { RecommendedRunesCard } from "./RecommendedRunesCard";
import { useChampSelect } from "./useChampSelect";

export function RunesPage() {
  const { data: view } = useChampSelect();
  return (
    <PageLayout title="룬">
      {view?.active ? (
        <RecommendedRunesCard view={view} detailed />
      ) : (
        <EmptyState
          icon={Hexagon}
          title="추천 룬"
          description="챔피언 선택이 시작되면 추천 룬이 여기 나와요"
          preparing={false}
        />
      )}
    </PageLayout>
  );
}
