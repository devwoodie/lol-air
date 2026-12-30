import { Hexagon } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";

export function RunesPage() {
  return (
    <PageLayout title="룬">
      <EmptyState icon={Hexagon} title="룬·스펠 프리셋" />
    </PageLayout>
  );
}
