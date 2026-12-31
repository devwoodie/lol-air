import { Hexagon, History, House, Search, Settings, type LucideIcon } from "lucide-react";
import type { Page } from "./store";

export interface NavItem {
  page: Page;
  label: string;
  icon: LucideIcon;
  /** 롤 클라이언트에 연결돼야 쓸 수 있는 메뉴 (연결 전엔 흐리게) */
  requiresConnection?: boolean;
}

/** 왼쪽 메뉴 위쪽 */
export const MAIN_NAV: readonly NavItem[] = [
  { page: "home", label: "홈", icon: House },
  { page: "matches", label: "전적", icon: History, requiresConnection: true },
  { page: "runes", label: "룬", icon: Hexagon, requiresConnection: true },
  { page: "search", label: "검색", icon: Search },
];

/** 왼쪽 메뉴 맨 아래 */
export const SETTINGS_NAV: NavItem = { page: "settings", label: "설정", icon: Settings };
