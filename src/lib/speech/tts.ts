// Swedish text-to-speech through the phone's speech engine (Google TTS on Android).
// Chrome on Android may report the language as "sv_SE" and loads voices asynchronously.

export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

let voices: SpeechSynthesisVoice[] = [];
let loading: Promise<SpeechSynthesisVoice[]> | null = null;
const voiceListeners = new Set<() => void>();

function isSwedish(v: SpeechSynthesisVoice): boolean {
  return v.lang.replace('_', '-').toLowerCase().startsWith('sv');
}

/** Call fn whenever the browser's voice list changes. Returns a function that unsubscribes. */
export function onVoicesChange(fn: () => void): () => void {
  voiceListeners.add(fn);
  return () => voiceListeners.delete(fn);
}

// Chrome on Android can deliver its voice list long after start-up, so keep it fresh for the
// whole session instead of trusting the first answer.
if (ttsSupported) {
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    voices = window.speechSynthesis.getVoices();
    for (const fn of voiceListeners) fn();
  });
}

export function loadVoices(timeoutMs = 2000): Promise<SpeechSynthesisVoice[]> {
  if (!ttsSupported) return Promise.resolve([]);
  if (voices.length) return Promise.resolve(voices);
  loading ??= new Promise((resolve) => {
    const synth = window.speechSynthesis;
    const done = () => {
      voices = synth.getVoices();
      if (voices.length) {
        synth.removeEventListener('voiceschanged', done);
        resolve(voices);
      }
    };
    synth.addEventListener('voiceschanged', done);
    done();
    // Polling fallback: some builds never fire voiceschanged.
    const start = Date.now();
    const poll = setInterval(() => {
      voices = synth.getVoices();
      if (voices.length || Date.now() - start > timeoutMs) {
        clearInterval(poll);
        synth.removeEventListener('voiceschanged', done);
        // Still empty: let the next call ask again instead of keeping [] for the session.
        if (!voices.length) loading = null;
        resolve(voices);
      }
    }, 150);
  });
  return loading;
}

export function swedishVoices(): SpeechSynthesisVoice[] {
  return voices.filter(isSwedish);
}

/** Best Swedish voice: the saved one, else Google/natural/online voices, else any sv voice. */
export function pickVoice(preferredURI?: string): SpeechSynthesisVoice | null {
  const sv = swedishVoices();
  if (!sv.length) return null;
  if (preferredURI) {
    const v = sv.find((x) => x.voiceURI === preferredURI);
    if (v) return v;
  }
  const score = (v: SpeechSynthesisVoice) =>
    (/google/i.test(v.name) ? 4 : 0) + (/natural|neural|online|enhanced|premium/i.test(v.name) ? 3 : 0) + (v.localService ? 1 : 0);
  return [...sv].sort((a, b) => score(b) - score(a))[0];
}

let voiceURI: string | undefined;
let baseRate = 0.9;
export function configureTts(opts: { voiceURI?: string; rate?: number }): void {
  if (opts.voiceURI !== undefined) voiceURI = opts.voiceURI || undefined;
  if (opts.rate !== undefined) baseRate = opts.rate;
}

type Listener = (speaking: boolean) => void;
const listeners = new Set<Listener>();
export function onSpeakingChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit(on: boolean) {
  for (const fn of listeners) fn(on);
}

let current: { cancel: () => void } | null = null;

/**
 * Speak Swedish text. Resolves when finished (or after a safety timeout, because
 * `onend` sometimes never fires on Android).
 */
export async function speak(text: string, opts: { slow?: boolean; rate?: number } = {}): Promise<void> {
  if (!ttsSupported || !text.trim()) return;
  await loadVoices();
  stopSpeaking();
  const synth = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(voiceURI);
  if (voice) u.voice = voice;
  u.lang = voice?.lang.replace('_', '-') ?? 'sv-SE';
  u.rate = opts.rate ?? (opts.slow ? 0.65 : baseRate);
  return new Promise<void>((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      current = null;
      emit(false);
      resolve();
    };
    const timer = setTimeout(finish, 2500 + (text.length * 110) / u.rate);
    u.onend = finish;
    u.onerror = finish;
    current = {
      cancel: () => {
        synth.cancel();
        finish();
      },
    };
    emit(true);
    synth.speak(u);
  });
}

export function stopSpeaking(): void {
  if (current) current.cancel();
  else if (ttsSupported && window.speechSynthesis.speaking) window.speechSynthesis.cancel();
}

export function isSpeaking(): boolean {
  return !!current;
}
