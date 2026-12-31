import { Search } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { RemoteImage } from "../../components/RemoteImage";
import { championIconUrl, profileIconUrl } from "../../lib/cdragon";
import { SOURCE_LABEL, matchRange, type KnownPlayer } from "./known-players";

function Highlighted({ text, query }: { text: string; query: string }) {
  const range = matchRange(text, query);
  if (!range) return <>{text}</>;
  const [start, end] = range;
  return (
    <>
      {text.slice(0, start)}
      <b className="font-semibold text-air-text">{text.slice(start, end)}</b>
      {text.slice(end)}
    </>
  );
}

function PlayerIcon({ player }: { player: KnownPlayer }) {
  const src =
    player.championId !== null
      ? championIconUrl(player.championId)
      : player.profileIconId !== null
        ? profileIconUrl(player.profileIconId)
        : null;
  if (src) return <RemoteImage src={src} alt="" className="size-6 rounded-md bg-[#14141a]" />;
  return (
    <span
      aria-hidden="true"
      className="grid size-6 shrink-0 place-items-center rounded-md bg-air-surface-2 text-[10px] font-semibold text-air-muted"
    >
      {[...player.riotId][0]?.toUpperCase()}
    </span>
  );
}

interface SummonerComboboxProps {
  value: string;
  onChange: (value: string) => void;
  /** 입력값 또는 고른 추천으로 검색 */
  onSearch: (riotId: string) => void;
  suggestions: KnownPlayer[];
}

/**
 * 검색창 + 추천 드롭다운 (WAI-ARIA combobox). 한글 조합 중 Enter 는 무시한다
 * (조합을 끝내는 Enter 로 마지막 글자가 빠지거나 두 번 검색되지 않게).
 */
export function SummonerCombobox({
  value,
  onChange,
  onSearch,
  suggestions,
}: SummonerComboboxProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const visible = open && suggestions.length > 0 && value.trim().length > 0;
  const optionId = (index: number) => `${listId}-option-${index}`;

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const pick = (player: KnownPlayer) => {
    onChange(player.riotId);
    close();
    onSearch(player.riotId);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
      event.preventDefault();
      return;
    }
    const count = suggestions.length;
    switch (event.key) {
      case "ArrowDown":
        if (count === 0) return;
        event.preventDefault();
        setOpen(true);
        setActive((index) => (index + 1) % count);
        return;
      case "ArrowUp":
        if (count === 0) return;
        event.preventDefault();
        setOpen(true);
        setActive((index) => (index <= 0 ? count - 1 : index - 1));
        return;
      case "Escape":
        close();
        return;
      case "Enter": {
        event.preventDefault();
        const chosen = visible && active >= 0 ? suggestions[active] : undefined;
        if (chosen) {
          pick(chosen);
        } else {
          close();
          onSearch(value);
        }
        return;
      }
      default:
    }
  };

  return (
    <div className="relative flex-1">
      <label className="group flex items-center gap-2 rounded-lg bg-air-surface px-3 py-1.5 ring-1 ring-transparent transition-[background-color,box-shadow] duration-150 focus-within:bg-air-surface-2 focus-within:ring-air-accent/30 motion-reduce:transition-none">
        <Search
          className="size-3.5 text-air-faint transition-colors duration-150 group-focus-within:text-air-accent motion-reduce:transition-none"
          aria-hidden
        />
        <input
          type="search"
          role="combobox"
          aria-label="소환사 검색"
          aria-autocomplete="list"
          aria-expanded={visible}
          aria-controls={listId}
          aria-activedescendant={visible && active >= 0 ? optionId(active) : undefined}
          placeholder="이름#태그"
          autoComplete="off"
          spellCheck={false}
          value={value}
          onChange={(event) => {
            // 한글 조합 중에도 onChange 가 오므로 추천이 바로 바뀐다
            onChange(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          onBlur={close}
          className="w-full bg-transparent text-xs text-air-text outline-none placeholder:text-air-faint"
        />
      </label>
      {visible && (
        <ul
          id={listId}
          role="listbox"
          aria-label="추천 소환사"
          className="absolute top-[calc(100%+4px)] right-0 left-0 z-20 overflow-hidden rounded-lg bg-air-surface-2 py-1 shadow-lg"
        >
          {suggestions.map((player, index) => (
            <li
              key={player.riotId}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              // mousedown: 입력창 blur 로 닫히기 전에 고른다
              onMouseDown={(event) => {
                event.preventDefault();
                pick(player);
              }}
              onMouseEnter={() => setActive(index)}
              className={`flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-xs text-air-muted ${index === active ? "bg-air-surface" : ""}`}
            >
              <PlayerIcon player={player} />
              <span className="min-w-0 flex-1 truncate">
                <Highlighted text={player.riotId} query={value} />
              </span>
              <span className="shrink-0 text-[10px] text-air-faint">
                {SOURCE_LABEL[player.source]}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
