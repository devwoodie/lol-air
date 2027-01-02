import type { MatchFoundSound } from "@lol-air/shared";

/**
 * 게임 잡힘 효과음: 파일 없이 Web Audio 로 합성한 짧은 소리 네 가지(0.5~1.3초). 설정에서 고른다.
 * 음마다 0 에서 짧게 올라갔다가 0 근처로 내려와 딸깍 소리가 나지 않게 한다.
 *
 * - 웹뷰 자동재생 정책 때문에 사용자 동작 전에는 AudioContext 가 멈춰(suspended) 있을 수 있어,
 *   앱 첫 클릭 때 primeAudio() 로 깨워 둔다. 실패해도 조용히 넘어간다.
 * - 창이 숨겨져(트레이) 있어도 웹뷰가 살아 있으면 재생되는지는 실제 앱에서 확인 필요.
 */

interface Note {
  frequency: number;
  /** 시작 시각(초) */
  offset: number;
  /** 사라질 때까지(초) */
  length: number;
  /** 가장 클 때의 크기 (겹치는 음을 더해도 0.3 이하로) */
  peak: number;
}

interface Sound {
  wave: OscillatorType;
  notes: readonly Note[];
}

const SOUNDS: Record<MatchFoundSound, Sound> = {
  /** 차임: E5 → B5, 두 번째 음이 조금 겹쳐 이어진다 */
  chime: {
    wave: "sine",
    notes: [
      { frequency: 659.25, offset: 0, length: 0.22, peak: 0.18 },
      { frequency: 987.77, offset: 0.13, length: 0.35, peak: 0.18 },
    ],
  },
  /** 종: 한 번 치고 길게 울린다. 높은 배음일수록 먼저 사라진다 */
  bell: {
    wave: "sine",
    notes: [
      { frequency: 784, offset: 0, length: 1.3, peak: 0.16 },
      { frequency: 1568, offset: 0, length: 0.8, peak: 0.07 },
      { frequency: 2163.8, offset: 0, length: 0.45, peak: 0.04 },
    ],
  },
  /** 마림바: C5 → E5 → G5 → C6 를 짧게 톡톡 */
  marimba: {
    wave: "triangle",
    notes: [
      { frequency: 523.25, offset: 0, length: 0.16, peak: 0.24 },
      { frequency: 659.25, offset: 0.1, length: 0.16, peak: 0.24 },
      { frequency: 783.99, offset: 0.2, length: 0.16, peak: 0.24 },
      { frequency: 1046.5, offset: 0.3, length: 0.3, peak: 0.24 },
    ],
  },
  /** 알람: 두 음을 세 번 되풀이해 자리를 비워도 알아차리기 쉽다 */
  alarm: {
    wave: "triangle",
    notes: [0, 0.45, 0.9].flatMap((offset) => [
      { frequency: 880, offset, length: 0.16, peak: 0.28 },
      { frequency: 1174.66, offset: offset + 0.17, length: 0.2, peak: 0.28 },
    ]),
  },
};
const ATTACK_SEC = 0.012;
const SILENT_GAIN = 0.0008;
const TAIL_SEC = 0.02;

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
export function playChime(sound: MatchFoundSound) {
  const ctx = audioContext();
  if (!ctx) return;
  try {
    resumeQuietly(ctx);
    const start = ctx.currentTime + 0.01;
    const { wave, notes } = SOUNDS[sound];
    for (const note of notes) {
      const at = start + note.offset;
      const oscillator = ctx.createOscillator();
      oscillator.type = wave;
      oscillator.frequency.setValueAtTime(note.frequency, at);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(note.peak, at + ATTACK_SEC);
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
