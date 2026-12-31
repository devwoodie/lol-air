import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
// 로고 글꼴: 매칭 시간 같은 숫자 강조에만 (라틴 700, 약 17KB)
import "@fontsource/exo-2/latin-700.css";
import "./styles.css";

const queryClient = new QueryClient({
  defaultOptions: {
    // 로컬 클라이언트라 빠르게 한 번만 다시 시도. 값이 바뀌면 lcu://event 로 다시 불러온다.
    queries: { retry: 1, staleTime: 30_000 },
  },
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
