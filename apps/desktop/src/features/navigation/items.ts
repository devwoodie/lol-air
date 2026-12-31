import { History, House, Search, Settings, Swords, type LucideIcon } from "lucide-react";
import type { Page } from "./store";

export interface NavItem {
  page: Page;
  label: string;
  icon: LucideIcon;
  /** 롤 클라이언트에 연결돼야 보이는 메뉴 (연결 전엔 숨김) */
  requiresConnection?: boolean;
}

/** 왼쪽 메뉴 위쪽 */
export const MAIN_NAV: readonly NavItem[] = [
  { page: "home", label: "홈", icon: House },
  { page: "search", label: "소환사 검색", icon: Search },
  // 고른 챔피언이 생기면 그 얼굴·이름으로 바뀐다 (SideNav 의 ChampionNavButton)
  { page: "champion", label: "선택 챔피언", icon: Swords, requiresConnection: true },
  { page: "matches", label: "전적", icon: History, requiresConnection: true },
];

/** 롤 클라이언트에 연결돼야 보이는 화면 */
export const CONNECTION_PAGES: ReadonlySet<Page> = new Set(
  MAIN_NAV.filter((item) => item.requiresConnection).map((item) => item.page),
);

/** 왼쪽 메뉴 맨 아래 */
export const SETTINGS_NAV: NavItem = { page: "settings", label: "설정", icon: Settings };
