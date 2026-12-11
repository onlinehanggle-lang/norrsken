// Speech recognition through Chrome's Web Speech API (sv-SE). On Android it always needs
// the network. A new recognizer is created for every attempt; the result is normally decided
// on 'end', but every attempt settles even if 'end' never comes.
//
// Chrome for Android: 'start' fires as soon as Chrome begins building the Android recognizer;
// 'audiostart' only when Android reports onReadyForSpeech – up to a second or two later, longer
// on a cold start. Anything said in between is lost, which wipes out a short single word. So the
// UI invites speech only on 'audiostart' (onReady), never on a timer.

import { isSpeaking, stopSpeaking } from './tts';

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
  onaudiostart: (() => void) | null;
  onsoundstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onnomatch: (() => void) | null;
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

export type AsrError =
  /** Silence: nothing was heard. */
  | 'no-speech'
  /** Something was heard, but the recognizer couldn't make words of it (Android NO_MATCH). */
  | 'no-match'
  /** The microphone never opened. */
  | 'start-timeout'
  | 'not-allowed'
  | 'network'
  | 'audio-capture'
  | 'language-not-supported'
  | 'unsupported'
  | 'aborted'
  | 'other';

/** When each recognizer event came, in ms after listen(), for the speech log. */
export type AsrTimeline = Partial<Record<'start' | 'audiostart' | 'speechstart' | 'speechend' | 'nomatch' | 'error' | 'end', number>>;

export type AsrResult =
  | { ok: true; alternatives: { text: string; confidence: number }[]; timeline?: AsrTimeline }
  | { ok: false; error: AsrError; timeline?: AsrTimeline };

export interface ListenHandle {
  result: Promise<AsrResult>;
  stop(): void;
  abort(): void;
}

export interface ListenOptions {
  maxMs?: number;
  onInterim?: (text: string) => void;
  onSpeechStart?: () => void;
  /** Called once the microphone is really recording – the moment to say "Speak now". */
  onReady?: () => void;
}

/** Debug hook: when set, recognition is simulated (see the #/debug screen). */
export let fakeRecognizer: ((opts: ListenOptions) => Promise<AsrResult>) | null = null;
export function setFakeRecognizer(fn: typeof fakeRecognizer): void {
  fakeRecognizer = fn;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Chrome doesn't always fire 'end' (159/160 skip it after a denied permission or an abort during
 * the permission prompt), so an attempt never waits longer than this for it.
 */
const SAFETY_MS = 30_000;

/** If the microphone hasn't opened this long after 'start', give up and say so. */
const START_TIMEOUT_MS = 8_000;

const ERRORS: Record<string, AsrError> = {
  'no-speech': 'no-speech',
  'not-allowed': 'not-allowed',
  'service-not-allowed': 'not-allowed',
  network: 'network',
  'audio-capture': 'audio-capture',
  'language-not-supported': 'language-not-supported',
  aborted: 'aborted',
};

export function listen(opts: ListenOptions = {}): ListenHandle {
  if (fakeRecognizer) {
    queueMicrotask(() => opts.onReady?.());
    const p = fakeRecognizer(opts);
    return { result: p, stop() {}, abort() {} };
  }
  const C = ctor();
  if (!C) return { result: Promise.resolve({ ok: false, error: 'unsupported' }), stop() {}, abort() {} };

  const t0 = now();
  const timeline: AsrTimeline = {};
  const mark = (k: keyof AsrTimeline) => (timeline[k] ??= Math.round(now() - t0));

  let rec: SR | null = null;
  let stopTimer: ReturnType<typeof setTimeout> | undefined;
  let safetyTimer: ReturnType<typeof setTimeout> | undefined;
  let startTimer: ReturnType<typeof setTimeout> | undefined;
  let settled = false;
  /** Stopped or failed: the attempt is ending, so it must never announce "Speak now" again. */
  let winding = false;
  let resolve!: (r: AsrResult) => void;
  const result = new Promise<AsrResult>((r) => (resolve = r));
  // Every way out goes through here, so the result settles exactly once.
  const settle = (r: AsrResult) => {
    if (settled) return;
    settled = true;
    clearTimeout(stopTimer);
    clearTimeout(safetyTimer);
    clearTimeout(startTimer);
    resolve({ ...r, timeline });
  };

  void (async () => {
    // Never let the app's own voice be recognized: if it was speaking, give the speaker a moment
    // to fall silent. Otherwise start at once.
    const wasSpeaking = isSpeaking() || (typeof window !== 'undefined' && !!window.speechSynthesis?.speaking);
    stopSpeaking();
    await wait(wasSpeaking ? 300 : 0);
    if (settled) return;
    if (winding) return settle({ ok: false, error: 'aborted' }); // stopped before it began
    rec = new C();
    rec.lang = 'sv-SE';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    const finals: { text: string; confidence: number }[][] = [];
    let lastInterim = '';
    let error: AsrError | null = null;
    /** The recognizer detected speech, even if it made no words of it. */
    let heardSound = false;
    const outcome = (): AsrResult => {
      if (finals.length) {
        // Join multiple final segments; keep the alternatives of the last segment.
        const head = finals
          .slice(0, -1)
          .map((f) => f[0].text)
          .join(' ');
        const last = finals[finals.length - 1];
        return {
          ok: true,
          alternatives: last.map((a) => ({ text: head ? `${head} ${a.text}` : a.text, confidence: a.confidence })),
        };
      }
      if (lastInterim) return { ok: true, alternatives: [{ text: lastInterim, confidence: 0 }] };
      // Speech was detected but no words came out – a lone short word often ends like this.
      if (heardSound && (error === null || error === 'no-speech')) return { ok: false, error: 'no-match' };
      return { ok: false, error: error ?? 'no-speech' };
    };
    const giveUpIn = (ms: number) => {
      clearTimeout(safetyTimer);
      safetyTimer = setTimeout(() => {
        settle(outcome());
        rec?.abort();
      }, ms);
    };

    let ready = false;
    const markReady = () => {
      if (ready || settled || winding) return;
      ready = true;
      clearTimeout(startTimer);
      // The time limit starts when the microphone is really open.
      clearTimeout(stopTimer);
      stopTimer = setTimeout(() => rec?.stop(), opts.maxMs ?? 8000);
      giveUpIn(SAFETY_MS);
      opts.onReady?.();
    };
    rec.onstart = () => {
      mark('start');
      startTimer = setTimeout(() => {
        if (ready) return;
        settle({ ok: false, error: 'start-timeout' });
        rec?.abort();
      }, START_TIMEOUT_MS);
    };
    rec.onaudiostart = () => {
      mark('audiostart');
      markReady();
    };
    // Chrome never sends these before 'audiostart'; for other engines they also mean "recording".
    rec.onsoundstart = () => {
      heardSound = true;
      markReady();
    };
    rec.onspeechstart = () => {
      mark('speechstart');
      heardSound = true;
      markReady();
      opts.onSpeechStart?.();
    };
    rec.onspeechend = () => mark('speechend');
    rec.onnomatch = () => {
      mark('nomatch');
      error = 'no-match';
    };
    rec.onresult = (e) => {
      if (settled) return;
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
      mark('error');
      winding = true;
      clearTimeout(startTimer);
      error = ERRORS[e.error] ?? 'other';
      // A blocked microphone may never be followed by 'end', so answer right away. After any
      // other error 'end' normally follows at once; don't keep the mic "listening" if it doesn't.
      if (error === 'not-allowed') settle({ ok: false, error });
      else giveUpIn(1500);
    };
    rec.onend = () => {
      mark('end');
      settle(outcome());
    };
    try {
      rec.start();
    } catch {
      settle({ ok: false, error: 'other' });
      return;
    }
    // Covers a permission prompt left open (it comes before 'start').
    giveUpIn(SAFETY_MS);
  })().catch(() => settle({ ok: false, error: 'other' }));

  return {
    result,
    stop: () => {
      winding = true;
      clearTimeout(startTimer);
      rec?.stop();
    },
    abort: () => {
      settle({ ok: false, error: 'aborted' });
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
