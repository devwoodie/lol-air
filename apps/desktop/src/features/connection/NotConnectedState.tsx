import type { LucideIcon } from "lucide-react";
import { EmptyState } from "../../components/EmptyState";

/** 연결이 필요한 화면의 연결 전 빈 상태 */
export function NotConnectedState({ icon }: { icon: LucideIcon }) {
  return <EmptyState icon={icon} title="롤을 켜면 여기에 나와요" preparing={false} />;
}
