import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listen, type AsrResult, type ListenOptions } from './asr';

/** Stands in for Chrome's recognizer; the tests fire its events by hand. */
class FakeRecognizer {
  static last: FakeRecognizer | null = null;
  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  onstart: (() => void) | null = null;
  onaudiostart: (() => void) | null = null;
  onspeechstart: (() => void) | null = null;
  stops = 0;
  aborts = 0;
  constructor() {
    FakeRecognizer.last = this;
  }
  start() {}
  stop() {
    this.stops++;
  }
  abort() {
    this.aborts++;
  }
  hear(text: string, isFinal: boolean, confidence = 0.9) {
    const res = Object.assign([{ transcript: text, confidence }], { isFinal });
    this.onresult?.({ resultIndex: 0, results: [res] });
  }
}

/** Starts listening and waits until the recognizer exists (listen first waits 300 ms). */
async function begin(opts?: ListenOptions) {
  const h = listen(opts);
  let out: AsrResult | undefined;
  void h.result.then((r) => (out = r));
  await vi.advanceTimersByTimeAsync(300);
  return { h, rec: FakeRecognizer.last!, result: () => out };
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeRecognizer.last = null;
  // listen() looks the constructor up on window at call time, so no module reset is needed.
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognizer);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('listen', () => {
  it('returns what was heard when Chrome ends normally', async () => {
    const { rec, result } = await begin();
    rec.onaudiostart?.();
    rec.hear('hej', true);
    rec.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(result()).toEqual({ ok: true, alternatives: [{ text: 'hej', confidence: 0.9 }] });
  });

  it('answers at once when the microphone is blocked, without waiting for end', async () => {
    for (const error of ['not-allowed', 'service-not-allowed']) {
      const { rec, result } = await begin();
      rec.onerror?.({ error });
      await vi.advanceTimersByTimeAsync(0);
      expect(result()).toEqual({ ok: false, error: 'not-allowed' });
    }
  });

  it('starts the time limit when the microphone opens, not during the permission prompt', async () => {
    const { rec } = await begin({ maxMs: 6000 });
    await vi.advanceTimersByTimeAsync(10_000); // the permission prompt is still open
    expect(rec.stops).toBe(0);
    rec.onaudiostart?.();
    await vi.advanceTimersByTimeAsync(5_999);
    expect(rec.stops).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(rec.stops).toBe(1);
  });

  it('settles on its own when Chrome never sends end', async () => {
    const { rec, result } = await begin();
    await vi.advanceTimersByTimeAsync(29_000);
    expect(result()).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(result()).toEqual({ ok: false, error: 'no-speech' });
    expect(rec.aborts).toBe(1);
  });

  it('keeps what it heard when it gives up', async () => {
    const { rec, result } = await begin({ maxMs: 7000 });
    rec.onaudiostart?.();
    rec.hear('hej då', false);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(rec.stops).toBe(1);
    expect(result()).toEqual({ ok: true, alternatives: [{ text: 'hej då', confidence: 0 }] });
  });

  it('settles right away when aborted, also before the recognizer exists', async () => {
    const early = listen();
    early.abort();
    await expect(early.result).resolves.toEqual({ ok: false, error: 'aborted' });
    await vi.advanceTimersByTimeAsync(300);
    expect(FakeRecognizer.last).toBeNull();

    const { h, rec, result } = await begin();
    h.abort();
    rec.hear('för sent', true); // a late result no longer counts
    await vi.advanceTimersByTimeAsync(0);
    expect(result()).toEqual({ ok: false, error: 'aborted' });
    expect(rec.aborts).toBe(1);
  });

  it('reports an unsupported language as its own error', async () => {
    const { rec, result } = await begin();
    rec.onerror?.({ error: 'language-not-supported' });
    rec.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(result()).toEqual({ ok: false, error: 'language-not-supported' });
  });
});
