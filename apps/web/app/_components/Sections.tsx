import {
  ChevronDown,
  History,
  PanelTop,
  RefreshCw,
  Search,
  Sparkles,
  Swords,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { KO, type FeatureKey, type LandingContent, type Segment } from "../../content/landing";
import { CopyCommand } from "./CopyCommand";

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-lg font-semibold text-air-text">
      {children}
    </h2>
  );
}

const FEATURE_ICONS: Record<FeatureKey, LucideIcon> = {
  autoAccept: Zap,
  runes: Sparkles,
  champion: Swords,
  matches: History,
  tray: PanelTop,
  update: RefreshCw,
};

/** 문장 조각을 그린다: 굵은 조각은 <b> */
function Segments({ parts }: { parts: Segment[] }) {
  return (
    <>
      {parts.map((part, index) =>
        typeof part === "string" ? (
          part
        ) : (
          <b key={index} className="text-air-text">
            {part.strong}
          </b>
        ),
      )}
    </>
  );
}

export function Features({ content = KO }: { content?: LandingContent }) {
  const { features } = content;
  return (
    <section aria-labelledby="features" className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <SectionTitle id="features">{features.title}</SectionTitle>
        <span className="inline-flex items-center gap-1 rounded-full bg-air-surface px-2 py-0.5 text-[11px] text-air-muted">
          <Search className="size-3" aria-hidden />
          {features.comingSoon}
        </span>
      </div>
      <ul data-testid="features" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {features.items.map(({ key, title, body }) => {
          const Icon = FEATURE_ICONS[key];
          return (
            <li
              key={key}
              className="flex h-full min-w-0 flex-col gap-2 rounded-xl bg-air-surface p-4"
            >
              <Icon className="size-4 text-air-accent" aria-hidden />
              <h3 className="text-sm font-semibold">{title}</h3>
              <p className="text-[13px] leading-relaxed text-air-muted">{body}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Steps({ steps }: { steps: Segment[][] }) {
  return (
    <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[13px] leading-relaxed text-air-muted marker:text-air-faint">
      {steps.map((parts, index) => (
        <li key={index}>
          <Segments parts={parts} />
        </li>
      ))}
    </ol>
  );
}

const QUARANTINE_COMMAND = "xattr -dr com.apple.quarantine /Applications/LOL.AIR.app";

export function Install({ content = KO }: { content?: LandingContent }) {
  const { install } = content;
  return (
    <section aria-labelledby="install" className="flex min-w-0 flex-col gap-4">
      <SectionTitle id="install">{install.title}</SectionTitle>
      <div data-testid="install" className="grid min-w-0 gap-3 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3 rounded-xl bg-air-surface p-4">
          <h3 className="text-sm font-semibold">Mac</h3>
          <Steps steps={install.mac} />
          <p className="text-[12px] text-air-faint">{install.terminal}</p>
          <CopyCommand command={QUARANTINE_COMMAND} labels={content.copy} />
        </div>
        <div className="flex min-w-0 flex-col gap-3 rounded-xl bg-air-surface p-4">
          <h3 className="text-sm font-semibold">Windows</h3>
          <Steps steps={install.windows} />
        </div>
      </div>
      <p className="text-[12px] leading-relaxed text-air-faint">{install.why}</p>
    </section>
  );
}

export function Faq({ content = KO }: { content?: LandingContent }) {
  const { faq } = content;
  return (
    <section aria-labelledby="faq" className="flex min-w-0 flex-col gap-4">
      <SectionTitle id="faq">{faq.title}</SectionTitle>
      <div className="flex flex-col gap-2">
        {faq.items.map(({ q, a }) => (
          <details key={q} className="group rounded-xl bg-air-surface px-4 py-3">
            <summary className="flex list-none items-center justify-between gap-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-air-accent [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown
                className="size-4 shrink-0 text-air-faint transition-transform group-open:rotate-180 motion-reduce:transition-none"
                aria-hidden
              />
            </summary>
            <p className="mt-2 text-[13px] leading-relaxed text-air-muted">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
