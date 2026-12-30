import type { FlashKey } from "@lol-air/shared";
import { SegmentedControl } from "../../components/SegmentedControl";
import { useSettings, useUpdateSettings } from "./useSettings";

const FLASH_OPTIONS: readonly { value: FlashKey; label: string }[] = [
  { value: "keep", label: "그대로" },
  { value: "D", label: "D" },
  { value: "F", label: "F" },
];

/** 점멸 위치: 챔피언을 확정하면 점멸이 반대 칸일 때 바꾼다. "그대로"면 하지 않는다. */
export function FlashKeyRow() {
  const { data: settings } = useSettings();
  const { mutate: update } = useUpdateSettings();
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div>
        <p className="text-xs text-air-text">점멸 위치</p>
        <p className="mt-0.5 text-[11px] text-air-faint">
          챔피언을 확정하면 점멸을 이 칸으로 옮겨요
        </p>
      </div>
      <SegmentedControl
        label="점멸 위치"
        options={FLASH_OPTIONS}
        value={settings?.flashKey}
        disabled={!settings}
        onChange={(flashKey) => update({ flashKey })}
      />
    </div>
  );
}
