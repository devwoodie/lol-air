import { z } from "zod";

/** Riot ID `이름#태그`. 이름 3~16자, 태그 3~5자. */
export const RiotIdSchema = z.object({
  gameName: z.string().trim().min(3).max(16),
  tagLine: z.string().trim().min(3).max(5),
});
export type RiotId = z.infer<typeof RiotIdSchema>;

/** `이름#태그` 문자열을 나눈다. 형식이 맞지 않으면 null. */
export function parseRiotId(input: string): RiotId | null {
  const index = input.lastIndexOf("#");
  if (index < 0) return null;
  const result = RiotIdSchema.safeParse({
    gameName: input.slice(0, index),
    tagLine: input.slice(index + 1),
  });
  return result.success ? result.data : null;
}
