import { useId } from "react";
import { useConnectionStore } from "../connection/store";
import { MAIN_NAV, SETTINGS_NAV, type NavItem } from "./items";
import { useNavigationStore } from "./store";

export const NEEDS_CONNECTION_HINT = "롤 클라이언트에 연결되면 쓸 수 있어요";

function NavButton({ item }: { item: NavItem }) {
  const active = useNavigationStore((state) => state.page === item.page);
  const navigate = useNavigationStore((state) => state.navigate);
  const connected = useConnectionStore((state) => state.status === "connected");
  const hintId = useId();
  // 연결 전에도 들어갈 수는 있게 두고, 흐림 + 설명만 붙인다
  const unavailable = Boolean(item.requiresConnection) && !connected;
  const Icon = item.icon;
  const tone = active
    ? "bg-air-surface text-air-accent"
    : "text-air-faint hover:bg-air-surface-2/60 hover:text-air-muted";

  return (
    <li className="group relative">
      <button
        type="button"
        aria-label={item.label}
        aria-current={active ? "page" : undefined}
        aria-describedby={unavailable ? hintId : undefined}
        data-needs-connection={unavailable ? "true" : undefined}
        onClick={() => navigate(item.page)}
        className={`flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-air-accent ${tone}`}
      >
        <Icon
          className={`size-[18px] ${unavailable ? "opacity-40" : ""}`}
          strokeWidth={1.75}
          aria-hidden
        />
      </button>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-full z-20 ml-2 -translate-y-1/2 rounded-md bg-air-surface-2 px-2 py-1 text-[11px] whitespace-nowrap text-air-text opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {item.label}
        {unavailable && (
          <span id={hintId} className="block text-[10px] text-air-muted">
            {NEEDS_CONNECTION_HINT}
          </span>
        )}
      </span>
    </li>
  );
}

/** 왼쪽 메뉴. 배경은 타이틀 바와 같은 air-side 라 이어져 보인다. */
export function SideNav() {
  return (
    <nav
      aria-label="주요 메뉴"
      className="flex w-[52px] shrink-0 flex-col items-center justify-between bg-air-side py-2"
    >
      <ul className="flex flex-col gap-1.5">
        {MAIN_NAV.map((item) => (
          <NavButton key={item.page} item={item} />
        ))}
      </ul>
      <ul>
        <NavButton item={SETTINGS_NAV} />
      </ul>
    </nav>
  );
}
