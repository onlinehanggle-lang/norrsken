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
  onsoundstart: (() => void) | null = null;
  onspeechstart: (() => void) | null = null;
  onspeechend: (() => void) | null = null;
  onnomatch: (() => void) | null = null;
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

/** Starts listening and lets the recognizer be created (at once unless the app was speaking). */
async function begin(opts?: ListenOptions) {
  const h = listen(opts);
  let out: AsrResult | undefined;
  void h.result.then((r) => (out = r));
  await vi.advanceTimersByTimeAsync(0);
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
  it('returns what was heard when Chrome ends normally, with a timeline', async () => {
    const { rec, result } = await begin();
    rec.onstart?.();
    rec.onaudiostart?.();
    rec.hear('hej', true);
    rec.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(result()).toMatchObject({ ok: true, alternatives: [{ text: 'hej', confidence: 0.9 }] });
    const t = result()!.timeline!;
    for (const k of ['start', 'audiostart', 'end'] as const) expect(typeof t[k]).toBe('number');
  });

  it('answers at once when the microphone is blocked, without waiting for end', async () => {
    for (const error of ['not-allowed', 'service-not-allowed']) {
      const { rec, result } = await begin();
      rec.onerror?.({ error });
      await vi.advanceTimersByTimeAsync(0);
      expect(result()).toMatchObject({ ok: false, error: 'not-allowed' });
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

  it('says when the microphone is really recording, once', async () => {
    const onReady = vi.fn();
    const { rec } = await begin({ onReady });
    rec.onstart?.();
    expect(onReady).not.toHaveBeenCalled();
    rec.onaudiostart?.();
    rec.onsoundstart?.();
    rec.onspeechstart?.();
    await vi.advanceTimersByTimeAsync(1000);
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('never invites speech on a timer: waits however long the microphone takes', async () => {
    const onReady = vi.fn();
    const { rec } = await begin({ onReady, maxMs: 6000 });
    rec.onstart?.();
    await vi.advanceTimersByTimeAsync(5_000); // a cold start
    expect(onReady).not.toHaveBeenCalled();
    rec.onaudiostart?.();
    expect(onReady).toHaveBeenCalledTimes(1);
    // and the time limit runs from the moment the microphone opened
    await vi.advanceTimersByTimeAsync(5_999);
    expect(rec.stops).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(rec.stops).toBe(1);
  });

  it('gives up with start-timeout when the microphone never opens', async () => {
    const onReady = vi.fn();
    const { rec, result } = await begin({ onReady });
    rec.onstart?.();
    await vi.advanceTimersByTimeAsync(7_999);
    expect(result()).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(result()).toMatchObject({ ok: false, error: 'start-timeout' });
    expect(rec.aborts).toBe(1);
    expect(onReady).not.toHaveBeenCalled();
  });

  it('never says ready after an error, and answers 1.5 s after it', async () => {
    const onReady = vi.fn();
    const { rec, result } = await begin({ onReady });
    rec.onstart?.();
    await vi.advanceTimersByTimeAsync(1000);
    rec.onerror?.({ error: 'network' }); // and no 'end'
    await vi.advanceTimersByTimeAsync(1_499);
    expect(result()).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(result()).toMatchObject({ ok: false, error: 'network' });
    rec.onaudiostart?.();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(onReady).not.toHaveBeenCalled();
  });

  it('a stop while the microphone is still starting never turns into "Speak now"', async () => {
    const onReady = vi.fn();
    const { h, rec } = await begin({ onReady });
    rec.onstart?.();
    h.stop();
    expect(rec.stops).toBe(1);
    rec.onaudiostart?.();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(onReady).not.toHaveBeenCalled();
  });

  it('a stop before the recognizer exists ends the attempt', async () => {
    vi.stubGlobal('speechSynthesis', { speaking: true, cancel() {} });
    const h = listen();
    let out: AsrResult | undefined;
    void h.result.then((r) => (out = r));
    await vi.advanceTimersByTimeAsync(100);
    h.stop();
    await vi.advanceTimersByTimeAsync(300);
    expect(FakeRecognizer.last).toBeNull();
    expect(out).toMatchObject({ ok: false, error: 'aborted' });
  });

  it('starts listening at once when the app itself is silent', async () => {
    listen();
    await vi.advanceTimersByTimeAsync(0);
    expect(FakeRecognizer.last).not.toBeNull();
  });

  it('waits a moment when the app was still speaking, so its voice is not recorded', async () => {
    vi.stubGlobal('speechSynthesis', { speaking: true, cancel() {} });
    listen();
    await vi.advanceTimersByTimeAsync(299);
    expect(FakeRecognizer.last).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(FakeRecognizer.last).not.toBeNull();
  });

  it('never reports ready after an abort', async () => {
    const onReady = vi.fn();
    const { h, rec } = await begin({ onReady });
    rec.onstart?.();
    h.abort();
    await vi.advanceTimersByTimeAsync(3000);
    rec.onaudiostart?.();
    expect(onReady).not.toHaveBeenCalled();
  });

  it("reports 'no-match' when Android heard something but found no words", async () => {
    const { rec, result } = await begin();
    rec.onaudiostart?.();
    rec.onnomatch?.();
    rec.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(result()).toMatchObject({ ok: false, error: 'no-match' });
  });

  it("reports 'no-match' when speech was detected but no result came", async () => {
    const a = await begin();
    a.rec.onaudiostart?.();
    a.rec.onspeechstart?.();
    a.rec.onend?.(); // a bare end, as Chrome 160 sends for an empty segment
    await vi.advanceTimersByTimeAsync(0);
    expect(a.result()).toMatchObject({ ok: false, error: 'no-match' });

    const b = await begin();
    b.rec.onaudiostart?.();
    b.rec.onspeechstart?.();
    b.rec.onerror?.({ error: 'no-speech' });
    b.rec.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(b.result()).toMatchObject({ ok: false, error: 'no-match' });
  });

  it("still reports 'no-speech' for silence", async () => {
    const { rec, result } = await begin();
    rec.onaudiostart?.();
    rec.onerror?.({ error: 'no-speech' });
    rec.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(result()).toMatchObject({ ok: false, error: 'no-speech' });
  });

  it('settles on its own when Chrome never sends end', async () => {
    const { rec, result } = await begin();
    await vi.advanceTimersByTimeAsync(29_000);
    expect(result()).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(result()).toMatchObject({ ok: false, error: 'no-speech' });
    expect(rec.aborts).toBe(1);
  });

  it('keeps what it heard when it gives up', async () => {
    const { rec, result } = await begin({ maxMs: 7000 });
    rec.onaudiostart?.();
    rec.hear('hej då', false);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(rec.stops).toBe(1);
    expect(result()).toMatchObject({ ok: true, alternatives: [{ text: 'hej då', confidence: 0 }] });
  });

  it('settles right away when aborted, also before the recognizer exists', async () => {
    const early = listen();
    early.abort();
    await expect(early.result).resolves.toMatchObject({ ok: false, error: 'aborted' });
    await vi.advanceTimersByTimeAsync(300);
    expect(FakeRecognizer.last).toBeNull();

    const { h, rec, result } = await begin();
    h.abort();
    rec.hear('för sent', true); // a late result no longer counts
    await vi.advanceTimersByTimeAsync(0);
    expect(result()).toMatchObject({ ok: false, error: 'aborted' });
    expect(rec.aborts).toBe(1);
  });

  it('reports an unsupported language as its own error', async () => {
    const { rec, result } = await begin();
    rec.onerror?.({ error: 'language-not-supported' });
    rec.onend?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(result()).toMatchObject({ ok: false, error: 'language-not-supported' });
  });
});
