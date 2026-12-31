/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" / "false". 없으면 개발에서만 켜짐 */
  readonly VITE_SEARCH_ENABLED?: string;
  /** 검색 서버 주소. 없으면 개발 http://localhost:3900, 배포 https://lol-air.devwoodie.com */
  readonly VITE_SEARCH_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
