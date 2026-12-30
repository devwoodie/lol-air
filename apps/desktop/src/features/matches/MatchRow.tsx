import type { MatchSummary } from "@lol-air/shared";
import { useEffect, useRef, type ReactNode } from "react";
import { MatchLine } from "./MatchLine";

interface MatchRowProps {
  match: MatchSummary;
  expanded: boolean;
  /** 홈에서 이 경기를 눌러 왔으면 처음에 보이게 스크롤 */
  scrollOnMount?: boolean;
  onToggle: () => void;
  /** 펼쳤을 때 줄 아래에 보일 상세 */
  children: ReactNode;
}

/** 전적 한 줄. 누르면 바로 아래로 상세를 펼친다 */
export function MatchRow({
  match,
  expanded,
  scrollOnMount = false,
  onToggle,
  children,
}: MatchRowProps) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (scrollOnMount) ref.current?.scrollIntoView?.({ block: "start" });
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <li ref={ref} className="flex flex-col">
      <MatchLine match={match} expanded={expanded} onClick={onToggle} />
      {expanded && children}
    </li>
  );
}
