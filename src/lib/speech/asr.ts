// Speech recognition through Chrome's Web Speech API (sv-SE). On Android it always needs
// the network. A new recognizer is created for every attempt; the result is decided on 'end'.

import { stopSpeaking } from './tts';

type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  onspeechstart: (() => void) | null;
};
type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }> & { isFinal: boolean }>;
};

function ctor(): (new () => SR) | undefined {
  if (typeof window === 'undefined') return undefined;
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export const asrSupported = !!ctor();

export type AsrError = 'no-speech' | 'not-allowed' | 'network' | 'audio-capture' | 'unsupported' | 'aborted' | 'other';

export type AsrResult =
  | { ok: true; alternatives: { text: string; confidence: number }[] }
  | { ok: false; error: AsrError };

export interface ListenHandle {
  result: Promise<AsrResult>;
  stop(): void;
  abort(): void;
}

export interface ListenOptions {
  maxMs?: number;
  onInterim?: (text: string) => void;
  onSpeechStart?: () => void;
}

/** Debug hook: when set, recognition is simulated (see the #/debug screen). */
export let fakeRecognizer: ((opts: ListenOptions) => Promise<AsrResult>) | null = null;
export function setFakeRecognizer(fn: typeof fakeRecognizer): void {
  fakeRecognizer = fn;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function listen(opts: ListenOptions = {}): ListenHandle {
  if (fakeRecognizer) {
    const p = fakeRecognizer(opts);
    return { result: p, stop() {}, abort() {} };
  }
  const C = ctor();
  if (!C) return { result: Promise.resolve({ ok: false, error: 'unsupported' }), stop() {}, abort() {} };

  let rec: SR | null = null;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;
  let abortTimer: ReturnType<typeof setTimeout> | undefined;
  let aborted = false;

  const result = (async (): Promise<AsrResult> => {
    // Never let the app's own voice be recognized.
    stopSpeaking();
    await wait(300);
    if (aborted) return { ok: false, error: 'aborted' };
    return new Promise<AsrResult>((resolve) => {
      rec = new C();
      rec.lang = 'sv-SE';
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 5;
      const finals: { text: string; confidence: number }[][] = [];
      let lastInterim = '';
      let error: AsrError | null = null;

      rec.onspeechstart = () => opts.onSpeechStart?.();
      rec.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          const alts: { text: string; confidence: number }[] = [];
          for (let j = 0; j < res.length; j++) alts.push({ text: res[j].transcript.trim(), confidence: res[j].confidence });
          // On Android, interim results may arrive marked final with confidence 0.
          if (res.isFinal && alts.some((a) => a.confidence > 0)) finals.push(alts);
          else if (alts[0]?.text) {
            lastInterim = alts[0].text;
            opts.onInterim?.(lastInterim);
          }
        }
      };
      rec.onerror = (e) => {
        const map: Record<string, AsrError> = {
          'no-speech': 'no-speech',
          'not-allowed': 'not-allowed',
          'service-not-allowed': 'not-allowed',
          network: 'network',
          'audio-capture': 'audio-capture',
          aborted: 'aborted',
        };
        error = map[e.error] ?? 'other';
      };
      rec.onend = () => {
        clearTimeout(stopTimer);
        clearTimeout(abortTimer);
        if (finals.length) {
          // Join multiple final segments; keep the alternatives of the last segment.
          const head = finals
            .slice(0, -1)
            .map((f) => f[0].text)
            .join(' ');
          const last = finals[finals.length - 1];
          resolve({
            ok: true,
            alternatives: last.map((a) => ({ text: head ? `${head} ${a.text}` : a.text, confidence: a.confidence })),
          });
        } else if (lastInterim) {
          resolve({ ok: true, alternatives: [{ text: lastInterim, confidence: 0 }] });
        } else {
          resolve({ ok: false, error: error ?? 'no-speech' });
        }
      };
      try {
        rec.start();
      } catch {
        resolve({ ok: false, error: 'other' });
        return;
      }
      stopTimer = setTimeout(() => {
        rec?.stop();
        abortTimer = setTimeout(() => rec?.abort(), 2000);
      }, opts.maxMs ?? 8000);
    });
  })();

  return {
    result,
    stop: () => rec?.stop(),
    abort: () => {
      aborted = true;
      rec?.abort();
    },
  };
}

export async function micPermission(): Promise<PermissionState | 'unknown'> {
  try {
    const p = await navigator.permissions.query({ name: 'microphone' as PermissionName });
    return p.state;
  } catch {
    return 'unknown';
  }
}
