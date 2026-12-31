import { z } from "zod";

/** Riot ID 이름·태그 최대 길이. 글자 종류는 막지 않는다(실제로 있는지는 Riot 이 판단) */
export const GAME_NAME_MAX = 16;
export const TAG_LINE_MAX = 5;

/** Riot ID `이름#태그`. 구조만 본다: 앞뒤 공백 정리, 비어 있지 않음, 최대 길이 */
export const RiotIdSchema = z.object({
  gameName: z.string().trim().min(1).max(GAME_NAME_MAX),
  tagLine: z.string().trim().min(1).max(TAG_LINE_MAX),
});
export type RiotId = z.infer<typeof RiotIdSchema>;

export type RiotIdProblem = "noHash" | "emptyName" | "emptyTag" | "tooLong";

export type RiotIdCheck = { ok: true; riotId: RiotId } | { ok: false; reason: RiotIdProblem };

/** `이름#태그` 를 나누고, 안 되면 이유를 알려 준다 (`#` 은 꼭 하나) */
export function checkRiotId(input: string): RiotIdCheck {
  const parts = input.split("#");
  if (parts.length !== 2) return { ok: false, reason: "noHash" };
  const gameName = (parts[0] ?? "").trim();
  const tagLine = (parts[1] ?? "").trim();
  if (!gameName) return { ok: false, reason: "emptyName" };
  if (!tagLine) return { ok: false, reason: "emptyTag" };
  // 글자 수는 코드 포인트 기준(한글·이모지 한 글자 = 1)
  if ([...gameName].length > GAME_NAME_MAX || [...tagLine].length > TAG_LINE_MAX) {
    return { ok: false, reason: "tooLong" };
  }
  return { ok: true, riotId: { gameName, tagLine } };
}

/** `이름#태그` 문자열을 나눈다. 형식이 맞지 않으면 null. */
export function parseRiotId(input: string): RiotId | null {
  const result = checkRiotId(input);
  return result.ok ? result.riotId : null;
}
