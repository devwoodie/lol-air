interface Named {
  namesReady?: boolean;
}

interface QueryLike {
  state: { data?: Named; dataUpdateCount: number };
}

const RETRY_MS = 3_000;
/** 화면을 보고 있는 동안 처음 것까지 이만큼 받는다 */
const MAX_FETCHES = 5;

/**
 * 바뀌지 않는 값의 쿼리 옵션. 이름이 비어 오면 오래된 값으로 보고 잠깐 간격으로 다시 받고,
 * 그래도 비어 있으면 멈췄다가 화면을 다시 열 때 또 받는다.
 */
export const KEEP_ONCE_NAMED = {
  staleTime: ({ state }: QueryLike) => (state.data?.namesReady === false ? 0 : Infinity),
  refetchInterval: ({ state }: QueryLike) =>
    state.data?.namesReady === false && state.dataUpdateCount < MAX_FETCHES ? RETRY_MS : false,
} as const;
