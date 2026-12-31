import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ExternalLink, RotateCw } from "lucide-react";
import { useId, useState } from "react";
import { releaseNotesApi } from "../../lib/tauri";
import { useUpdateStatus } from "../update/queries";
import { toReleaseEntries, type ReleaseEntry } from "./releaseNotes";

function Entry({ entry }: { entry: ReleaseEntry }) {
  return (
    <li aria-label={entry.version} className="flex flex-col gap-1.5">
      <div className="flex items-baseline gap-2">
        <span className="text-xs font-semibold text-air-text">{entry.version}</span>
        {entry.date && <span className="text-[11px] text-air-faint">{entry.date}</span>}
        {entry.current && (
          <span className="rounded bg-air-accent/15 px-1.5 py-px text-[10px] font-medium text-air-accent">
            지금 버전
          </span>
        )}
      </div>
      {entry.sections.map((section) => (
        <div key={section.title} className="flex flex-col gap-0.5">
          <p className="text-[11px] text-air-muted">{section.title}</p>
          <ul className="flex list-disc flex-col gap-0.5 pl-4 text-[11.5px] leading-relaxed text-air-text marker:text-air-faint">
            {section.items.map((item, index) => (
              <li key={index}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </li>
  );
}

function Notes() {
  const { data: status } = useUpdateStatus();
  const notes = useQuery({
    queryKey: ["releaseNotes"],
    queryFn: () => releaseNotesApi.list(),
    staleTime: Infinity,
  });
  if (notes.isPending) return <p className="text-[11px] text-air-faint">불러오는 중이에요</p>;
  if (notes.isError) {
    return (
      <p className="flex items-center gap-2 text-[11px] text-air-muted">
        업데이트 내역을 불러오지 못했어요
        <button
          type="button"
          onClick={() => void notes.refetch()}
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-air-text hover:bg-air-surface-2 focus-visible:outline-2 focus-visible:outline-air-accent"
        >
          <RotateCw className="size-3" aria-hidden />
          다시 시도
        </button>
      </p>
    );
  }
  const entries = toReleaseEntries(notes.data, status?.currentVersion ?? null);
  return (
    <div className="flex flex-col gap-3">
      {entries.length === 0 ? (
        <p className="text-[11px] text-air-faint">아직 공개된 업데이트가 없어요</p>
      ) : (
        <ul aria-label="업데이트 내역" className="flex flex-col gap-3">
          {entries.map((entry) => (
            <Entry key={entry.version} entry={entry} />
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => void releaseNotesApi.openReleasesPage()}
        className="flex items-center gap-1 self-start rounded-md text-[11px] text-air-accent hover:underline focus-visible:outline-2 focus-visible:outline-air-accent"
      >
        GitHub에서 전체 보기
        <ExternalLink className="size-3" aria-hidden />
      </button>
    </div>
  );
}

/**
 * 설정 → 정보의 "업데이트 내역" 접는 줄(법적 고지와 같은 모양). 펼칠 때 처음 한 번 최근 공개 릴리스 노트를 불러온다.
 * 노트는 순수 함수로 글자만 뽑아 텍스트로 그린다(HTML 로 넣지 않음).
 */
export function ReleaseNotesRow() {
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
        <span className="text-xs text-air-text">업데이트 내역</span>
        <ChevronDown
          className={`size-3.5 text-air-faint transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <div id={panelId} hidden={!open} className="pb-2">
        {open && <Notes />}
      </div>
    </div>
  );
}
