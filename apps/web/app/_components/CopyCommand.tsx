"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

/** 터미널 명령 한 줄 + 복사 버튼 */
const DEFAULT_LABELS = { copy: "명령 복사", copied: "복사했어요" };

export function CopyCommand({
  command,
  labels = DEFAULT_LABELS,
}: {
  command: string;
  labels?: { copy: string; copied: string };
}) {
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
    <div className="relative min-w-0 rounded-lg bg-air-side">
      <pre className="overflow-x-auto py-2.5 pr-11 pl-3 text-[12px] leading-5 text-air-text [overflow-wrap:normal] [word-break:normal]">
        <code>{command}</code>
      </pre>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={copied ? labels.copied : labels.copy}
        className="absolute top-1.5 right-1.5 grid size-7 place-items-center rounded-md bg-air-side text-air-muted hover:bg-air-surface-2 hover:text-air-accent focus-visible:outline-2 focus-visible:outline-air-accent"
      >
        {copied ? (
          <Check className="size-3.5" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </button>
      <span aria-live="polite" className="sr-only">
        {copied ? labels.copied : ""}
      </span>
    </div>
  );
}
