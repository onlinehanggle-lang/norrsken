import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const swedish = { name: 'Swedish Sweden', lang: 'sv_SE', voiceURI: 'sv', localService: true } as SpeechSynthesisVoice;

/** A speechSynthesis whose voice list the test controls. */
function fakeSynth() {
  let list: SpeechSynthesisVoice[] = [];
  const handlers = new Set<() => void>();
  return {
    setVoices(v: SpeechSynthesisVoice[]) {
      list = v;
    },
    voicesChanged() {
      for (const h of handlers) h();
    },
    synth: {
      speaking: false,
      getVoices: () => list,
      addEventListener: (_: string, h: () => void) => void handlers.add(h),
      removeEventListener: (_: string, h: () => void) => void handlers.delete(h),
      cancel() {},
      speak() {},
    },
  };
}

// tts.ts checks for speechSynthesis at import time, so every test imports a fresh copy.
async function setup() {
  const f = fakeSynth();
  vi.stubGlobal('window', { speechSynthesis: f.synth });
  vi.resetModules();
  return { f, tts: await import('./tts') };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('voice list', () => {
  it('asks again after an empty list instead of keeping it for the session', async () => {
    const { f, tts } = await setup();
    const first = tts.loadVoices();
    await vi.advanceTimersByTimeAsync(2_500);
    expect(await first).toEqual([]);
    f.setVoices([swedish]);
    expect(await tts.loadVoices()).toEqual([swedish]);
  });

  it('picks up voices that arrive late and tells subscribers', async () => {
    const { f, tts } = await setup();
    const seen = vi.fn();
    tts.onVoicesChange(seen);
    const first = tts.loadVoices();
    await vi.advanceTimersByTimeAsync(2_500);
    expect(await first).toEqual([]);
    f.setVoices([swedish]);
    f.voicesChanged();
    expect(seen).toHaveBeenCalled();
    expect(tts.swedishVoices()).toEqual([swedish]);
  });
});
