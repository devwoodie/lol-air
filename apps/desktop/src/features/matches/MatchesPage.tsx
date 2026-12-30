import { History } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";

export function MatchesPage() {
  return (
    <PageLayout title="전적">
      <EmptyState icon={History} title="내 최근 전적" />
    </PageLayout>
  );
}
