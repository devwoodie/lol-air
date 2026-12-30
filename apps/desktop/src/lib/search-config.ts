/** 배포 검색 서버 (정식 키 승인 뒤 공개) */
const PRODUCTION_API = "https://lol-air.devwoodie.com";
const DEVELOPMENT_API = "http://localhost:3000";

export interface SearchConfig {
  /** 꺼져 있으면 "Riot 정식 API 키 승인 후 열려요" 빈 상태 */
  enabled: boolean;
  /** 검색 서버 주소 (Rust 가 허용한 주소만 쓴다) */
  apiBase: string;
}

/**
 * VITE_SEARCH_ENABLED (개발 기본 켜짐, 배포 기본 꺼짐), VITE_SEARCH_API_BASE
 * (개발 http://localhost:3000, 배포 https://lol-air.devwoodie.com). 키는 앱에 없다.
 */
export function searchConfig(): SearchConfig {
  const env = import.meta.env;
  const enabledFlag = env.VITE_SEARCH_ENABLED?.trim().toLowerCase();
  const enabled = enabledFlag ? enabledFlag === "true" : env.DEV;
  const apiBase = env.VITE_SEARCH_API_BASE?.trim() || (env.DEV ? DEVELOPMENT_API : PRODUCTION_API);
  return { enabled, apiBase };
}
