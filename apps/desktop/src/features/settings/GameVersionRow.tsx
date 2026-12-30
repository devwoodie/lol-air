import { GameVersionSchema } from "@lol-air/shared";
import { useQuery } from "@tanstack/react-query";
import { gameVersion } from "../../lib/tauri";
import { useConnectionStore } from "../connection/store";

/**
 * 설정 → 정보 "롤 패치" 줄. 연결돼 있으면 클라이언트 버전, 아니면 Data Dragon 최신(+ "최신").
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
    <div className="flex items-center justify-between py-2">
      <span className="text-xs text-air-text">롤 패치</span>
      <span className="text-xs text-air-muted">
        {data ? (
          <>
            <span>{data.version}</span>
            {data.latest && <span className="ml-1 text-[10px] text-air-faint">최신</span>}
          </>
        ) : (
          !isPending && "-"
        )}
      </span>
    </div>
  );
}
