import { Search } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";

export function SearchPage() {
  return (
    <PageLayout title="검색">
      <EmptyState icon={Search} title="소환사 검색" description="Riot 정식 API 키 승인 후 열려요" />
    </PageLayout>
  );
}
