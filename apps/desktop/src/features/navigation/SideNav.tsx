import { championIconUrl } from "../../lib/cdragon";
import { useSelectedChampionStore } from "../champion/store";
import { useConnectionStore } from "../connection/store";
import { MAIN_NAV, SETTINGS_NAV, type NavItem } from "./items";
import { useNavigationStore } from "./store";

function NavButton({ item }: { item: NavItem }) {
  const active = useNavigationStore((state) => state.page === item.page);
  const navigate = useNavigationStore((state) => state.navigate);
  const Icon = item.icon;
  const tone = active
    ? "bg-air-surface text-air-accent"
    : "text-air-faint hover:bg-air-surface-2/60 hover:text-air-muted";

  return (
    <li className="group relative">
      {active && (
        <span
          aria-hidden="true"
          data-testid="nav-active-bar"
          className="absolute top-1/2 -left-2.5 h-3 w-0.5 -translate-y-1/2 rounded-full bg-air-accent"
        />
      )}
      <button
        type="button"
        aria-label={item.label}
        aria-current={active ? "page" : undefined}
        onClick={() => navigate(item.page)}
        className={`flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-air-accent ${tone}`}
      >
        <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
      </button>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-full z-20 ml-2 -translate-y-1/2 rounded-md bg-air-surface-2 px-2 py-1 text-[11px] whitespace-nowrap text-air-text opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
      >
        {item.label}
      </span>
    </li>
  );
}

const TOOLTIP_CLASS =
  "pointer-events-none absolute top-1/2 left-full z-20 ml-2 -translate-y-1/2 rounded-md bg-air-surface-2 px-2 py-1 text-[11px] whitespace-nowrap text-air-text opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100";

/**
 * 선택 챔피언 메뉴. 아직 안 골랐으면 비활성(흐림, 클릭·키보드 포커스 안 됨)이고,
 * 비활성 버튼은 마우스 이벤트를 받지 않아(pointer-events-none) 감싸는 li 가 hover 를 받아 툴팁을 띄운다.
 * 고르면 챔피언 얼굴·이름으로 바뀐다.
 */
function ChampionNavButton({ item }: { item: NavItem }) {
  const active = useNavigationStore((state) => state.page === item.page);
  const navigate = useNavigationStore((state) => state.navigate);
  const view = useSelectedChampionStore((state) => state.view);
  const championId = view?.championId ?? null;
  const name = view?.championName ?? null;
  const Icon = item.icon;

  if (championId === null || !name) {
    return (
      <li className="group relative">
        <button
          type="button"
          aria-label={item.label}
          disabled
          className="pointer-events-none flex size-8 items-center justify-center rounded-lg text-air-faint opacity-40"
        >
          <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
        </button>
        <span aria-hidden="true" className={TOOLTIP_CLASS}>
          {item.label}
          <span className="block text-[10px] text-air-muted">챔피언을 고르면 열려요</span>
        </span>
      </li>
    );
  }

  return (
    <li className="group relative">
      {active && (
        <span
          aria-hidden="true"
          data-testid="nav-active-bar"
          className="absolute top-1/2 -left-2.5 h-3 w-0.5 -translate-y-1/2 rounded-full bg-air-accent"
        />
      )}
      <button
        type="button"
        aria-label={name}
        aria-current={active ? "page" : undefined}
        onClick={() => navigate(item.page)}
        className={`flex size-8 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-air-accent ${active ? "bg-air-surface" : "hover:bg-air-surface-2/60"}`}
      >
        <img
          src={championIconUrl(championId)}
          alt=""
          draggable={false}
          className={`size-[22px] rounded-full ${active ? "ring-1 ring-air-accent" : ""}`}
        />
      </button>
      <span aria-hidden="true" className={TOOLTIP_CLASS}>
        {name}
      </span>
    </li>
  );
}

/** 왼쪽 메뉴. 배경은 타이틀 바와 같은 air-side 라 이어져 보인다. 연결이 필요한 메뉴는 연결 전엔 숨긴다. */
export function SideNav() {
  const connected = useConnectionStore((state) => state.status === "connected");
  const items = MAIN_NAV.filter((item) => connected || !item.requiresConnection);
  return (
    <nav
      aria-label="주요 메뉴"
      className="flex w-[52px] shrink-0 flex-col items-center justify-between bg-air-side py-2"
    >
      <ul className="flex flex-col gap-1.5">
        {items.map((item) =>
          item.page === "champion" ? (
            <ChampionNavButton key={item.page} item={item} />
          ) : (
            <NavButton key={item.page} item={item} />
          ),
        )}
      </ul>
      <ul>
        <NavButton item={SETTINGS_NAV} />
      </ul>
    </nav>
  );
}
