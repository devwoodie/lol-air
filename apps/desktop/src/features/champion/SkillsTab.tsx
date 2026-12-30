import type { Skill } from "@lol-air/shared";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "../../components/EmptyState";
import { RuneIcon } from "../../components/RuneIcon";
import { useChampionDetails } from "./queries";

function SkillRow({ skill }: { skill: Skill }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="flex gap-3 rounded-lg bg-air-surface p-2.5">
      <RuneIcon
        rune={{ id: 0, name: skill.name, iconUrl: skill.iconUrl }}
        className="size-8 bg-[#14141a]"
        square
      />
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-air-accent"
      >
        <span className="flex items-center gap-1.5">
          <span
            data-key
            className="grid size-[18px] place-items-center rounded-[5px] bg-air-surface-2 text-[10px] font-semibold text-air-text"
          >
            {skill.key}
          </span>
          <span className="text-xs font-semibold text-air-text">{skill.name}</span>
        </span>
        {/* 설명은 Rust 가 태그를 걷어 낸 텍스트. HTML 로 넣지 않고 줄바꿈만 살린다 */}
        <span
          className={`mt-1 block text-[12px] leading-relaxed whitespace-pre-line text-air-muted ${open ? "" : "line-clamp-2"}`}
        >
          {skill.description}
        </span>
      </button>
    </li>
  );
}

/** 스킬 탭: 패시브 + Q·W·E·R. 설명은 두 줄로 접고 누르면 펼친다 */
export function SkillsTab({ championId }: { championId: number }) {
  const { data: details, isError, isPending } = useChampionDetails(championId);
  if (isError) {
    return <EmptyState icon={Sparkles} title="스킬 정보를 불러오지 못했어요" preparing={false} />;
  }
  if (isPending || !details) {
    return <p className="text-xs text-air-faint">스킬 정보를 불러오는 중이에요</p>;
  }
  return (
    <ul aria-label="스킬" className="flex flex-col gap-1.5">
      {details.skills.map((skill) => (
        <SkillRow key={skill.key} skill={skill} />
      ))}
    </ul>
  );
}
