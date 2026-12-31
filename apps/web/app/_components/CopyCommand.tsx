"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** 터미널 명령 한 줄 + 복사 버튼 */
export function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="flex items-center gap-2 rounded-lg bg-air-side px-3 py-2">
      <code className="min-w-0 flex-1 overflow-x-auto text-[12px] whitespace-nowrap text-air-text">
        {command}
      </code>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? "복사했어요" : "명령 복사"}
        className="grid size-7 shrink-0 place-items-center rounded-md text-air-muted hover:bg-air-surface-2 hover:text-air-accent focus-visible:outline-2 focus-visible:outline-air-accent"
      >
        {copied ? (
          <Check className="size-3.5" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? "복사했어요" : ""}
      </span>
    </div>
  );
}
