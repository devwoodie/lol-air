import type { RuneInfo } from "@lol-air/shared";
import { RuneIcon } from "../../components/RuneIcon";

/** 아이템 7칸. 빈 칸은 회색 */
export function ItemSlots({
  items,
  size = "size-[22px]",
}: {
  items: (RuneInfo | null)[];
  size?: string;
}) {
  return (
    <ul aria-label="아이템" className="flex gap-0.5">
      {items.map((item, index) => (
        <li key={index} title={item?.name || undefined}>
          {item ? (
            <RuneIcon rune={item} className={`${size} bg-[#14141a]`} square />
          ) : (
            <div
              data-testid="empty-item"
              aria-hidden="true"
              className={`${size} rounded-md bg-air-surface-2/70`}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
