import type { RuneInfo } from "@lol-air/shared";
import { RemoteImage } from "./RemoteImage";

interface RuneIconProps {
  rune: RuneInfo;
  className?: string;
  /** 소환사 주문처럼 네모 아이콘 */
  square?: boolean;
}

/** 룬·룬 스타일·소환사 주문 아이콘. 주소가 없거나 못 받으면 회색 자리. */
export function RuneIcon({ rune, className = "", square = false }: RuneIconProps) {
  const shape = square ? "rounded-md" : "rounded-full";
  if (!rune.iconUrl) {
    return <div aria-hidden="true" className={`shrink-0 bg-air-surface-2 ${shape} ${className}`} />;
  }
  return (
    <RemoteImage
      src={rune.iconUrl}
      alt={rune.name}
      className={`object-contain ${shape} ${className}`}
    />
  );
}
