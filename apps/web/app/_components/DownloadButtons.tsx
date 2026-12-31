"use client";

import { Download, ExternalLink } from "lucide-react";
import { useSyncExternalStore } from "react";
import { detectOs, downloadButtons, type LatestRelease, type Os } from "../../lib/release";

const noop = () => () => {};

function readOs(): Os {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
  return detectOs(nav.userAgent, nav.userAgentData?.platform ?? "");
}

/** 다운로드 버튼 두 개. 방문자 OS 를 앞에·강조(서버에서는 모르므로 Mac 먼저, 강조 없음) */
export function DownloadButtons({ release }: { release: LatestRelease | null }) {
  const os = useSyncExternalStore(noop, readOs, () => "other" as const);
  return (
    <div className="flex flex-wrap gap-2">
      {downloadButtons(release, os).map((button) => (
        <a
          key={button.os}
          href={button.href}
          {...(button.external ? { target: "_blank", rel: "noreferrer" } : {})}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-air-accent motion-reduce:transition-none ${
            button.primary
              ? "bg-air-accent text-air-on-accent hover:bg-[#c8f2fa]"
              : "bg-air-surface text-air-text hover:bg-air-surface-2"
          }`}
        >
          {button.external ? (
            <ExternalLink className="size-4" aria-hidden />
          ) : (
            <Download className="size-4" aria-hidden />
          )}
          {button.label}
          {button.external && <span className="sr-only">(새 탭)</span>}
        </a>
      ))}
    </div>
  );
}
