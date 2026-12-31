import { z } from "zod";

/** 자동 업데이트 상태 (get_update_status, updater://changed) */
export const UpdateStatusSchema = z.object({
  /** 릴리스 빌드이고 서명 공개 키가 있을 때만 true (개발 버전이면 false) */
  enabled: z.boolean(),
  currentVersion: z.string(),
  /** 내려받아 설치만 남은 새 버전 "v0.2.0" */
  readyVersion: z.string().nullable(),
  checking: z.boolean(),
  /** 마지막 확인에서 새 버전이 없었음 */
  upToDate: z.boolean(),
});
export type UpdateStatus = z.infer<typeof UpdateStatusSchema>;
