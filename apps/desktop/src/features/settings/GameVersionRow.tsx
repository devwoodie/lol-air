import { GameVersionSchema } from "@lol-air/shared";
import { useQuery } from "@tanstack/react-query";
import { gameVersion } from "../../lib/tauri";
import { useConnectionStore } from "../connection/store";
import { VersionLine } from "./VersionLine";

/**
 * 설정 → 정보 "롤 패치 버전" 줄. 연결돼 있으면 클라이언트 버전, 아니면 Data Dragon 최신(+ "최신").
 * 화면을 열 때 한 번 받고, 연결 상태가 바뀌면 다시 받는다.
 */
export function GameVersionRow() {
  const connected = useConnectionStore((state) => state.status === "connected");
  const { data, isPending } = useQuery({
    queryKey: ["gameVersion", connected],
    queryFn: async () => GameVersionSchema.nullable().parse(await gameVersion()),
    staleTime: Infinity,
    retry: false,
  });
  return (
    <VersionLine
      label="롤 패치 버전"
      extras={data?.latest ? <span className="text-[10px] text-air-faint">최신</span> : undefined}
      value={data ? data.version : isPending ? "" : "-"}
    />
  );
}
