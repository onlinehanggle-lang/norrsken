// Vocab levels aren't hand-written: their teaching steps and exercises are generated
// from the word data with these templates.

import type { Mode } from '../types';
import type { ExerciseItem, TeachStep, Word } from './types';

export function firstSense(en: string): string {
  return en.split(';')[0].trim();
}

const VOWEL_SOUND = /^(a|e|i|o|u|hour|honest|heir)/i;

/** English cue for producing the word: nouns get an article so en/ett gets practised. */
export function enPrompt(w: Word): string {
  if (w.promptEn) return w.promptEn;
  const sense = firstSense(w.en);
  if (w.pos === 'noun' && w.gender && !/^(the|a|an|some) /i.test(sense)) {
    return `${VOWEL_SOUND.test(sense) && !/^(uni|use|eu)/i.test(sense) ? 'an' : 'a'} ${sense}`;
  }
  return sense;
}

/** Accepted Swedish answers for producing the word (display form first). */
export function svAnswers(w: Word): string[] {
  const out = [w.display];
  if (w.pos === 'verb' && !w.display.startsWith('(att)')) out.push(`(att) ${w.display}`);
  return [...out, ...(w.accept ?? [])];
}

export function wordItem(w: Word, mode: Mode, idSuffix = ''): ExerciseItem {
  const base = {
    id: `w:${w.id}:${mode}${idSuffix}`,
    kind: 'word' as const,
    wordId: w.id,
    sv: svAnswers(w),
    en: w.en,
    de: w.de,
    art: w.art,
  };
  switch (mode) {
    case 'read':
      return { ...base, mode, promptSv: w.display };
    case 'listen':
      return { ...base, mode, promptSv: w.display };
    case 'type':
      return { ...base, mode, promptEn: enPrompt(w) };
    case 'speak':
      return { ...base, mode, promptEn: enPrompt(w) };
  }
}

function shuffle<T>(a: T[], rand: () => number): T[] {
  const out = a.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Shuffle, then spread items so the same word (or sentence) isn't asked twice in a row. */
function spread(items: ExerciseItem[], rand: () => number): ExerciseItem[] {
  const key = (x: ExerciseItem) => x.wordId ?? x.sv[0];
  const pool = shuffle(items, rand);
  const out: ExerciseItem[] = [];
  while (pool.length) {
    const last = out[out.length - 1];
    const i = pool.findIndex((x) => !last || key(x) !== key(last));
    out.push(pool.splice(i === -1 ? 0 : i, 1)[0]);
  }
  return out;
}

/** A grammar or pronunciation lesson's written practice, in a fresh order each round. */
export function authoredPractice(items: ExerciseItem[], caps: Caps, rand = Math.random): ExerciseItem[] {
  return spread(
    items.filter((i) => allowed(i.mode, caps)),
    rand,
  );
}

export interface Caps {
  asr: boolean;
  tts: boolean;
}

function allowed(mode: Mode, caps: Caps): boolean {
  return !(mode === 'speak' && !caps.asr) && !(mode === 'listen' && !caps.tts);
}

/** Teaching sequence: word cards in groups of ~5, each group followed by a short mini-practice. */
export function vocabTeach(words: Word[], caps: Caps, rand = Math.random): TeachStep[] {
  const steps: TeachStep[] = [];
  const groups: Word[][] = [];
  const size = words.length > 10 ? 5 : words.length > 6 ? 4 : 3;
  for (let i = 0; i < words.length; i += size) groups.push(words.slice(i, i + size));
  // Avoid a tiny last group.
  if (groups.length > 1 && groups[groups.length - 1].length < 3) {
    const last = groups.pop()!;
    groups[groups.length - 1].push(...last);
  }
  for (const g of groups) {
    for (const w of g) steps.push({ k: 'word', id: w.id });
    const items = g.map((w, i) => {
      const modes: Mode[] = i % 2 ? ['read', 'type'] : ['listen', 'speak'];
      const m = modes.find((x) => allowed(x, caps)) ?? 'read';
      return wordItem(w, m, ':mini');
    });
    steps.push({ k: 'practice', title: 'Quick check', items: spread(items, rand) });
  }
  return steps;
}

/** The practice part: every word once in an "understand" and once in a "produce" mode, plus extra production. */
export function vocabPractice(words: Word[], caps: Caps, rand = Math.random): ExerciseItem[] {
  const items: ExerciseItem[] = [];
  words.forEach((w, i) => {
    const understand: Mode = i % 2 === 0 && caps.tts ? 'listen' : 'read';
    const produce: Mode = i % 3 === 0 && caps.asr ? 'speak' : 'type';
    items.push(wordItem(w, understand), wordItem(w, produce));
    if (i % 2 === 1) {
      const extra: Mode = produce === 'type' && caps.asr ? 'speak' : 'type';
      items.push(wordItem(w, extra, ':2'));
    }
  });
  return spread(items, rand);
}
