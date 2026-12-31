"use client";

import { Download, ExternalLink } from "lucide-react";
import { useSyncExternalStore } from "react";
import { downloadButtons, isMobileDevice, type LatestRelease } from "../../lib/release";
import { KO, type LandingContent } from "../../content/landing";

const noop = () => () => {};

type NavigatorWithHints = Navigator & { userAgentData?: { mobile?: boolean } };

function readMobile(): boolean {
  const nav = navigator as NavigatorWithHints;
  return isMobileDevice(nav.userAgent, nav.userAgentData?.mobile ?? false);
}

/** 다운로드 버튼 두 개: Windows 앞·주 버튼, Mac 뒤·보조(휴대폰 세로 쌓기에서도 Windows 가 위). 휴대폰이면 PC 안내 */
export function DownloadButtons({
  release,
  content = KO,
}: {
  release: LatestRelease | null;
  content?: LandingContent;
}) {
  const mobile = useSyncExternalStore(noop, readMobile, () => false);
  return (
    <div className="flex flex-col gap-2">
      {/* 휴대폰은 세로로 쌓고 전체 폭, 640px 이상은 옆으로 */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {downloadButtons(release).map((button) => (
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
            {content.download[button.os]}
            {button.external && <span className="sr-only">{content.newTab}</span>}
          </a>
        ))}
      </div>
      {mobile && <p className="text-[12px] text-air-muted">{content.download.mobileHint}</p>}
    </div>
  );
}
