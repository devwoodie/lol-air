import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { GameMap, SettingsPatch } from "@lol-air/shared";

/**
 * Tauri 명령·이벤트 얇은 래퍼. 테스트에서는 이 모듈을 모킹한다.
 * 응답 검증(zod)은 쓰는 쪽(features)에서 한다.
 */

export const LCU_STATUS_EVENT = "lcu://status";
export const LCU_EVENT = "lcu://event";

export const lcu = {
  status: () => invoke<unknown>("lcu_status"),
  currentSummoner: () => invoke<unknown>("get_current_summoner"),
  rankedStats: () => invoke<unknown>("get_ranked_stats"),
};

export const SETTINGS_CHANGED_EVENT = "settings://changed";
export const SETTINGS_LOCK_EVENT = "settings://lock";
export const READY_CHECK_EVENT = "matchmaking://ready-check";

export const CHAMP_SELECT_CHANGED_EVENT = "champselect://changed";
export const RUNES_APPLIED_EVENT = "runes://applied";

export const runesApi = {
  champSelect: () => invoke<unknown>("get_champ_select"),
  /** 추천 index 를 "LOL.AIR 챔피언" 페이지에 쓴다 */
  apply: (index: number) => invoke<unknown>("apply_rune_page", { index }),
  /** 룬 구조(스타일별 핵심·일반·파편 줄) */
  styles: () => invoke<unknown>("get_rune_styles"),
};

export const championApi = {
  /** 이름·칭호·얼굴·스킬 */
  details: (championId: number) => invoke<unknown>("get_champion_details", { championId }),
  /** Riot 게임 속 추천 아이템 (협곡 일반, 포지션이 있으면 그 포지션용) */
  itemBuild: (championId: number, position: string | null, map: GameMap) =>
    invoke<unknown>("get_item_build", { championId, position, map }),
  /** 내 최근 전적에서 그 챔피언·그 맵 기록 */
  record: (championId: number, map: GameMap) =>
    invoke<unknown>("get_champion_record", { championId, map }),
};

export const QUEUE_SEARCH_EVENT = "matchmaking://search";

/** 매칭 대기 시간: 지금 찾는 중이면 시작 시각·예상 시간 */
export const queueSearchApi = {
  current: () => invoke<unknown>("get_queue_search"),
};

export function onQueueSearch(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(QUEUE_SEARCH_EVENT, handler);
}

export const MATCHES_CHANGED_EVENT = "matches://changed";

export const matchesApi = {
  /** 내 최근 20판 (최근 것 먼저) */
  recent: () => invoke<unknown>("get_recent_matches"),
  /** 경기 상세 (10명, 우리 팀 먼저) */
  detail: (gameId: number) => invoke<unknown>("get_match_detail", { gameId }),
};

/** 소환사 검색: Rust 가 우리 검색 서버에 요청한다(웹뷰 CORS 를 피하고, 경기는 SQLite 캐시) */
export const searchApi = {
  summoner: (apiBase: string, riotId: string, platform: string) =>
    invoke<unknown>("search_summoner", { apiBase, riotId, platform }),
  /** start 부터 10판 (전적 줄 모양) */
  matches: (apiBase: string, puuid: string, start: number) =>
    invoke<unknown>("search_matches", { apiBase, puuid, start }),
  detail: (apiBase: string, matchId: string, puuid: string) =>
    invoke<unknown>("search_match_detail", { apiBase, matchId, puuid }),
};

/** 로그인 시 자동 실행 (OS 등록: macOS LaunchAgent, Windows 레지스트리 Run) */
export const autostartApi = {
  get: () => invoke<unknown>("get_autostart"),
  /** 등록·해제 뒤 다시 읽은 상태 */
  set: (enabled: boolean) => invoke<unknown>("set_autostart", { enabled }),
};

export const UPDATE_CHANGED_EVENT = "updater://changed";

/** 자동 업데이트 (확인·내려받기는 Rust 가 알아서, 설치는 사용자가 누를 때) */
export const updaterApi = {
  status: () => invoke<unknown>("get_update_status"),
  /** 지금 확인 (새 버전이면 내려받기까지) */
  check: () => invoke<unknown>("check_for_update"),
  /** 설치 후 다시 시작. 게임 중이면 force 없이는 { kind: "inGame" } */
  install: (force: boolean) => invoke<unknown>("install_update", { force }),
};

/** 업데이트 내역 (GitHub 공개 릴리스, Rust 가 받아 앱 실행 중 캐시) */
export const releaseNotesApi = {
  list: () => invoke<unknown>("get_release_notes"),
  /** GitHub 릴리스 페이지를 기본 브라우저로 */
  openReleasesPage: () => invoke<unknown>("open_releases_page"),
};

/** 이용약관·개인정보처리방침을 기본 브라우저로 (주소는 Rust 에 고정, 화면은 종류만 고름) */
export const legalApi = {
  open: (page: "terms" | "privacy") => invoke<unknown>("open_legal_page", { page }),
};

export const settingsApi = {
  /** 큐를 돌리는 중이라 일부 설정을 못 바꾸는지 */
  locked: () => invoke<unknown>("get_settings_lock"),
  get: () => invoke<unknown>("get_settings"),
  update: (patch: SettingsPatch) => invoke<unknown>("update_settings", { patch }),
};

/** 롤 패치 버전 (연결돼 있으면 클라이언트, 아니면 Data Dragon 최신). 못 받으면 null */
export function gameVersion(): Promise<unknown> {
  return invoke<unknown>("get_game_version");
}

type Unsubscribe = () => void;

/** 이벤트 구독. 돌려받은 함수를 부르면 해제한다(구독이 끝나기 전에 불러도 안전). */
function subscribe(event: string, handler: (payload: unknown) => void): Unsubscribe {
  let unlisten: Unsubscribe | null = null;
  let cancelled = false;
  listen<unknown>(event, (message) => handler(message.payload))
    .then((stop) => {
      if (cancelled) stop();
      else unlisten = stop;
    })
    .catch(() => {
      // Tauri 밖(브라우저 미리보기 등)에서는 이벤트가 없다
    });
  return () => {
    cancelled = true;
    unlisten?.();
  };
}

export function onLcuStatus(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(LCU_STATUS_EVENT, handler);
}

export function onLcuEvent(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(LCU_EVENT, handler);
}

export function onSettingsChanged(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(SETTINGS_CHANGED_EVENT, handler);
}

export function onSettingsLock(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(SETTINGS_LOCK_EVENT, handler);
}

export function onReadyCheck(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(READY_CHECK_EVENT, handler);
}

export function onChampSelectChanged(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(CHAMP_SELECT_CHANGED_EVENT, handler);
}

export function onRunesApplied(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(RUNES_APPLIED_EVENT, handler);
}

/** 게임이 끝나 전적이 바뀌었을 수 있음 */
export function onMatchesChanged(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(MATCHES_CHANGED_EVENT, handler);
}

export function onUpdateChanged(handler: (payload: unknown) => void): Unsubscribe {
  return subscribe(UPDATE_CHANGED_EVENT, handler);
}
