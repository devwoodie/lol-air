import { Info } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Dialog } from "./Dialog";
import { Disclaimer } from "./Disclaimer";

/** 화면 구석의 정보 아이콘. 누르면 비보증 문구를 대화상자로 보여 준다. */
export function InfoButton({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label="정보"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`rounded-full p-1 text-air-faint transition-colors hover:text-air-muted focus-visible:outline-2 focus-visible:outline-air-accent ${className}`}
      >
        <Info className="size-3.5" aria-hidden />
      </button>
      {open && (
        <Dialog title="정보" onClose={close} returnFocusRef={buttonRef}>
          <Disclaimer />
        </Dialog>
      )}
    </>
  );
}
