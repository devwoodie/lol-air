import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { Disclaimer } from "../../components/Disclaimer";
import { legalApi } from "../../lib/tauri";

const LINK =
  "rounded-sm text-[11px] text-air-accent hover:underline focus-visible:outline-2 focus-visible:outline-air-accent";

/**
 * 설정 → 정보의 "법적 고지" 접는 줄. 기본은 접힘, 펼치면 Riot 비보증 문구(한국어 + 영어 원문)와
 * 이용약관·개인정보처리방침 링크(기본 브라우저, 주소는 Rust 에 고정).
 * 펼침은 높이 애니메이션 없이 바로 보이고, 화살표 회전만 짧게(동작 줄이기면 없음).
 */
export function LegalNotice() {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between py-2 text-left focus-visible:outline-2 focus-visible:outline-air-accent"
      >
        <span className="text-xs text-air-text">법적 고지</span>
        <ChevronDown
          className={`size-3.5 text-air-faint transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <div id={panelId} hidden={!open} className="flex flex-col gap-2 pb-2">
        <Disclaimer />
        <p className="flex items-center gap-1.5 text-[11px] text-air-faint">
          <button type="button" onClick={() => void legalApi.open("terms")} className={LINK}>
            이용약관
          </button>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => void legalApi.open("privacy")} className={LINK}>
            개인정보처리방침
          </button>
        </p>
      </div>
    </div>
  );
}
