import { getCurrentWindow } from "@tauri-apps/api/window";
import { Minus, Square, X, type LucideIcon } from "lucide-react";

interface ControlProps {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  danger?: boolean;
}

function Control({ label, icon: Icon, onClick, danger = false }: ControlProps) {
  const hover = danger ? "hover:bg-red-600 hover:text-white" : "hover:bg-air-surface-2";
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`flex h-full w-11 items-center justify-center text-air-muted transition-colors hover:text-air-text ${hover}`}
    >
      <Icon className="size-3.5" strokeWidth={1.75} aria-hidden />
    </button>
  );
}

/** Windows·Linux 용 창 버튼(최소화·최대화·닫기). Mac 은 OS 신호등 버튼을 쓴다. */
export function WindowControls() {
  return (
    <div className="flex h-full">
      <Control label="창 최소화" icon={Minus} onClick={() => void getCurrentWindow().minimize()} />
      <Control
        label="창 최대화"
        icon={Square}
        onClick={() => void getCurrentWindow().toggleMaximize()}
      />
      <Control label="창 닫기" icon={X} onClick={() => void getCurrentWindow().close()} danger />
    </div>
  );
}
