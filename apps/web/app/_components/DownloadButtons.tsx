"use client";

import { Download, ExternalLink } from "lucide-react";
import { useSyncExternalStore } from "react";
import {
  detectOs,
  downloadButtons,
  isMobileDevice,
  type LatestRelease,
  type Os,
} from "../../lib/release";

const noop = () => () => {};

type NavigatorWithHints = Navigator & { userAgentData?: { platform?: string; mobile?: boolean } };

function readOs(): Os {
  const nav = navigator as NavigatorWithHints;
  return detectOs(nav.userAgent, nav.userAgentData?.platform ?? "");
}

function readMobile(): boolean {
  const nav = navigator as NavigatorWithHints;
  return isMobileDevice(nav.userAgent, nav.userAgentData?.mobile ?? false);
}

/** 다운로드 버튼 두 개. 방문자 OS를 앞에·강조(서버에서는 모르므로 Mac 먼저, 강조 없음) */
export function DownloadButtons({ release }: { release: LatestRelease | null }) {
  const os = useSyncExternalStore(noop, readOs, () => "other" as const);
  const mobile = useSyncExternalStore(noop, readMobile, () => false);
  return (
    <div className="flex flex-col gap-2">
      {/* 휴대폰은 세로로 쌓고 전체 폭, 640px 이상은 옆으로 */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {downloadButtons(release, os).map((button) => (
          <a
            key={button.os}
            href={button.href}
            {...(button.external ? { target: "_blank", rel: "noreferrer" } : {})}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 sm:w-auto text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-air-accent motion-reduce:transition-none ${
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
      {mobile && (
        <p className="text-[12px] text-air-muted">데스크톱 앱이에요. PC에서 내려받아 주세요.</p>
      )}
    </div>
  );
}
