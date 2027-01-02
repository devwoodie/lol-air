import type { MatchFoundSound } from "@lol-air/shared";
import { Volume2 } from "lucide-react";
import { SegmentedControl } from "../../components/SegmentedControl";
import { playChime } from "../../lib/chime";
import { useSettings, useUpdateSettings } from "./useSettings";

const SOUND_OPTIONS: readonly { value: MatchFoundSound; label: string }[] = [
  { value: "chime", label: "차임" },
  { value: "bell", label: "종" },
  { value: "marimba", label: "마림바" },
  { value: "alarm", label: "알람" },
];

/** 게임 잡힘 효과음: 고른 소리는 "들어 보기"로 듣는다. 게임 잡힘 알림을 끄면 나지 않으므로 같이 흐려진다. */
export function MatchFoundSoundRow() {
  const { data: settings } = useSettings();
  const { mutate: update } = useUpdateSettings();
  const disabled = !settings?.matchFoundNotify.enabled;
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <p className="text-xs text-air-text">효과음</p>
        <p className="mt-0.5 text-[11px] text-air-faint">게임이 잡히면 이 소리로 알려요</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          disabled={disabled}
          onClick={() => settings && playChime(settings.matchFoundSound)}
          className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-air-muted transition-colors enabled:hover:bg-air-surface-2 enabled:hover:text-air-text disabled:opacity-40"
        >
          <Volume2 className="size-3" aria-hidden />
          들어 보기
        </button>
        <SegmentedControl
          label="효과음"
          options={SOUND_OPTIONS}
          value={settings?.matchFoundSound}
          disabled={disabled}
          onChange={(matchFoundSound) => update({ matchFoundSound })}
        />
      </div>
    </div>
  );
}
