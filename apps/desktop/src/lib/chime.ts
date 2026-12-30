/**
 * 게임 잡힘 효과음: 파일 없이 Web Audio 로 합성한 짧은 2음 차임(약 0.5초).
 * 음마다 0 에서 짧게 올라갔다가 0 근처로 내려와 딸깍 소리가 나지 않게 한다.
 *
 * - 웹뷰 자동재생 정책 때문에 사용자 동작 전에는 AudioContext 가 멈춰(suspended) 있을 수 있어,
 *   앱 첫 클릭 때 primeAudio() 로 깨워 둔다. 실패해도 조용히 넘어간다.
 * - 창이 숨겨져(트레이) 있어도 웹뷰가 살아 있으면 재생되는지는 실제 앱에서 확인 필요.
 */

/** E5 → B5, 두 번째 음이 조금 겹쳐 이어진다 */
const NOTES = [
  { frequency: 659.25, offset: 0, length: 0.22 },
  { frequency: 987.77, offset: 0.13, length: 0.35 },
] as const;
const PEAK_GAIN = 0.18;
const ATTACK_SEC = 0.012;
const SILENT_GAIN = 0.0008;
const TAIL_SEC = 0.02;

export const CHIME_DURATION_SEC = Math.max(...NOTES.map((n) => n.offset + n.length)) + TAIL_SEC;

let context: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (context) return context;
  const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  if (typeof Ctor !== "function") return null;
  try {
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

function resumeQuietly(ctx: AudioContext) {
  if (ctx.state !== "suspended") return;
  ctx.resume().catch(() => {
    // 자동재생 정책으로 막혀도 앱 동작에는 영향 없다
  });
}

/** 앱 첫 클릭 때 부른다: 멈춘 AudioContext 를 깨워 둔다 */
export function primeAudio() {
  const ctx = audioContext();
  if (ctx) resumeQuietly(ctx);
}

/** 효과음 한 번 */
export function playChime() {
  const ctx = audioContext();
  if (!ctx) return;
  try {
    resumeQuietly(ctx);
    const start = ctx.currentTime + 0.01;
    for (const note of NOTES) {
      const at = start + note.offset;
      const oscillator = ctx.createOscillator();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(note.frequency, at);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(PEAK_GAIN, at + ATTACK_SEC);
      gain.gain.exponentialRampToValueAtTime(SILENT_GAIN, at + note.length);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(at);
      oscillator.stop(at + note.length + TAIL_SEC);
    }
  } catch {
    // 소리를 못 내도 알림·화면 표시는 그대로
  }
}

/** 테스트 전용: 만들어 둔 AudioContext 를 버린다 */
export function resetChimeForTest() {
  context = null;
}
