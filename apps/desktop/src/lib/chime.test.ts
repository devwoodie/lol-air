import { CHIME_DURATION_SEC, playChime, primeAudio, resetChimeForTest } from "./chime";

interface Ramp {
  kind: string;
  value: number;
  time: number;
}

class FakeParam {
  ramps: Ramp[] = [];
  setValueAtTime(value: number, time: number) {
    this.ramps.push({ kind: "set", value, time });
  }
  linearRampToValueAtTime(value: number, time: number) {
    this.ramps.push({ kind: "linear", value, time });
  }
  exponentialRampToValueAtTime(value: number, time: number) {
    this.ramps.push({ kind: "exp", value, time });
  }
}

const created = { oscillators: [] as FakeOscillator[], gains: [] as { gain: FakeParam }[] };

class FakeOscillator {
  type = "";
  frequency = new FakeParam();
  startAt = -1;
  stopAt = -1;
  connect() {
    return this;
  }
  start(time: number) {
    this.startAt = time;
  }
  stop(time: number) {
    this.stopAt = time;
  }
}

class FakeAudioContext {
  state = "suspended";
  currentTime = 10;
  destination = {};
  resume = vi.fn(async () => {
    this.state = "running";
  });
  createOscillator() {
    const oscillator = new FakeOscillator();
    created.oscillators.push(oscillator);
    return oscillator;
  }
  createGain() {
    const node = { gain: new FakeParam(), connect: () => node };
    created.gains.push(node);
    return node;
  }
}

beforeEach(() => {
  created.oscillators = [];
  created.gains = [];
  resetChimeForTest();
  vi.stubGlobal("AudioContext", FakeAudioContext);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("게임 잡힘 효과음", () => {
  it("두 음을 차례로, 전체 0.4~0.6초", () => {
    playChime();
    expect(created.oscillators).toHaveLength(2);
    const [first, second] = created.oscillators as [FakeOscillator, FakeOscillator];
    expect(second.startAt).toBeGreaterThan(first.startAt);
    const end = Math.max(first.stopAt, second.stopAt) - first.startAt;
    expect(end).toBeGreaterThanOrEqual(0.4);
    expect(end).toBeLessThanOrEqual(0.6);
    expect(CHIME_DURATION_SEC).toBeLessThanOrEqual(0.6);
  });

  it("소리는 0 에서 시작해 0 근처로 끝난다 (딸깍 소리 없게)", () => {
    playChime();
    for (const { gain } of created.gains) {
      const first = gain.ramps[0];
      const last = gain.ramps.at(-1);
      expect(first?.value).toBe(0);
      expect(last?.value).toBeLessThanOrEqual(0.001);
      expect(Math.max(...gain.ramps.map((r) => r.value))).toBeLessThanOrEqual(0.3);
    }
  });

  it("AudioContext 가 없으면 조용히 넘어간다", () => {
    vi.stubGlobal("AudioContext", undefined);
    expect(() => playChime()).not.toThrow();
    expect(() => primeAudio()).not.toThrow();
  });

  it("첫 클릭 때 resume, 실패해도 조용히", async () => {
    primeAudio();
    playChime();
    expect(created.oscillators).toHaveLength(2);

    resetChimeForTest();
    class Failing extends FakeAudioContext {
      override resume = vi.fn(async () => {
        throw new Error("blocked");
      });
    }
    vi.stubGlobal("AudioContext", Failing);
    expect(() => primeAudio()).not.toThrow();
    await Promise.resolve();
  });
});
