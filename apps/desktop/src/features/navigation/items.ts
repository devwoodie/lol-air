import { Hexagon, History, House, Search, Settings, type LucideIcon } from "lucide-react";
import type { Page } from "./store";

export interface NavItem {
  page: Page;
  label: string;
  icon: LucideIcon;
}

/** 왼쪽 메뉴 위쪽 */
export const MAIN_NAV: readonly NavItem[] = [
  { page: "home", label: "홈", icon: House },
  { page: "matches", label: "전적", icon: History },
  { page: "runes", label: "룬", icon: Hexagon },
  { page: "search", label: "검색", icon: Search },
];

/** 왼쪽 메뉴 맨 아래 */
export const SETTINGS_NAV: NavItem = { page: "settings", label: "설정", icon: Settings };
