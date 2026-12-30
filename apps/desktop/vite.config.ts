import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import process from "node:process";

const host = process.env.TAURI_DEV_HOST;

// https://vite.dev/config/
export default defineConfig(() => ({
  plugins: [react(), tailwindcss()],

  // Tauri 개발용 설정 (`tauri dev`, `tauri build` 에서만 쓰임)
  // 1. Rust 오류를 가리지 않게
  clearScreen: false,
  // 2. Tauri 는 고정 포트를 기대한다
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. src-tauri 는 감시하지 않는다
      ignored: ["**/src-tauri/**"],
    },
  },
}));
