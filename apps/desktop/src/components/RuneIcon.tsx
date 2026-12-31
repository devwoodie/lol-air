import type { RuneInfo } from "@lol-air/shared";
import { RemoteImage } from "./RemoteImage";

/** 룬·룬 스타일 아이콘. 주소가 없거나 못 받으면 회색 자리. */
export function RuneIcon({ rune, className = "" }: { rune: RuneInfo; className?: string }) {
  if (!rune.iconUrl) {
    return (
      <div aria-hidden="true" className={`shrink-0 rounded-full bg-air-surface-2 ${className}`} />
    );
  }
  return (
    <RemoteImage
      src={rune.iconUrl}
      alt={rune.name}
      className={`rounded-full object-contain ${className}`}
    />
  );
}
