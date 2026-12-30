import { DISCLAIMER_EN, DISCLAIMER_KO } from "@lol-air/shared";

/** Riot 비보증 문구 (한국어 + 영어 원문). 정보 대화상자·설정 화면에서 함께 쓴다. */
export function Disclaimer() {
  return (
    <div className="flex flex-col gap-3 text-xs leading-relaxed text-air-muted">
      <p>{DISCLAIMER_KO}</p>
      <p lang="en">{DISCLAIMER_EN}</p>
    </div>
  );
}
