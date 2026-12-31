import { History } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";
import { PageLayout } from "../../components/PageLayout";
import { NotConnectedState } from "../connection/NotConnectedState";
import { useConnectionStore } from "../connection/store";

export function MatchesPage() {
  const connected = useConnectionStore((state) => state.status === "connected");
  return (
    <PageLayout title="전적">
      {connected ? (
        <EmptyState icon={History} title="내 최근 전적" />
      ) : (
        <NotConnectedState icon={History} />
      )}
    </PageLayout>
  );
}
