// Judges a speech-recognition result against the accepted Swedish answers.
// Single words must match exactly (after normalization); sentences may differ slightly
// as long as every content word is present. The learner can always override.

import { normalize, speechTokens, FUNCTION_WORDS } from './normalize';
import { expandDigits } from './numbersSv';
import { expandAll } from './variants';
import { similarity } from './distance';

export interface SpeechCheckInput {
  /** Accepted answers (variant syntax allowed, see variants.ts). */
  accepted: string[];
  /** Recognizer alternatives, best first. */
  alternatives: string[];
  /** Extra answers the learner chose to accept for this item. */
  userVariants?: string[];
}

export type SpeechVerdict = 'right' | 'close' | 'wrong';

export interface SpeechCheckResult {
  verdict: SpeechVerdict;
  /** What the recognizer heard (best alternative), for display. */
  heard: string;
  /** The accepted answer it was compared with. */
  matched?: string;
  score: number;
  hint?: 'missingArticle' | 'gender';
}

const ARTICLES = new Set(['en', 'ett']);

function key(tokens: string[]): string {
  return tokens.join(' ');
}

function withoutArticle(t: string[]): string[] {
  return ARTICLES.has(t[0]) ? t.slice(1) : t;
}

function isSingle(t: string[]): boolean {
  return withoutArticle(t).length <= 1;
}

export function checkSpeech(input: SpeechCheckInput): SpeechCheckResult {
  const heard = (input.alternatives[0] ?? '').trim();
  const targets = expandAll([...input.accepted, ...(input.userVariants ?? [])])
    .map((t) => speechTokens(normalize(t)))
    .filter((t) => t.length);
  const alts: string[][] = [];
  for (const a of input.alternatives) {
    for (const v of expandDigits(normalize(a))) {
      const toks = speechTokens(v);
      if (toks.length) alts.push(toks);
    }
  }
  if (!alts.length || !targets.length) return { verdict: 'wrong', heard, score: 0 };

  let best = { score: -1, target: targets[0] };
  let gender: SpeechCheckResult | undefined;

  for (const t of targets) {
    const single = isSingle(t);
    for (const a of alts) {
      if (key(a) === key(t)) return { verdict: 'right', heard, matched: key(t), score: 1 };

      const tCore = withoutArticle(t);
      const aCore = withoutArticle(a);
      if (tCore.length && key(tCore) === key(aCore)) {
        const tArt = ARTICLES.has(t[0]) ? t[0] : undefined;
        const aArt = ARTICLES.has(a[0]) ? a[0] : undefined;
        if (tArt && aArt && tArt !== aArt) {
          gender ??= { verdict: 'close', heard, matched: key(t), score: 0.9, hint: 'gender' };
        } else {
          return {
            verdict: 'right',
            heard,
            matched: key(t),
            score: 0.97,
            hint: tArt && !aArt ? 'missingArticle' : undefined,
          };
        }
      }

      // A lone short word is hard for the recognizer, so the app suggests saying it twice:
      // the word said twice or inside a tiny frame ("där där", "ja där") counts.
      if (single && tCore.length === 1 && aCore.length >= 2 && aCore.length <= 3 && aCore.includes(tCore[0])) {
        const tArt = ARTICLES.has(t[0]) ? t[0] : undefined;
        return {
          verdict: 'right',
          heard,
          matched: key(t),
          score: 0.95,
          hint: tArt && !a.includes(tArt) ? 'missingArticle' : undefined,
        };
      }

      const sim = similarity(key(a), key(t));
      if (!single) {
        const aset = new Set(a);
        const contentOk = t.filter((w) => !FUNCTION_WORDS.has(w)).every((w) => aset.has(w));
        if (sim >= 0.85 && contentOk) return { verdict: 'right', heard, matched: key(t), score: sim };
      }
      if (sim > best.score) best = { score: sim, target: t };
    }
  }
  if (gender) return gender;
  const closeAt = isSingle(best.target) ? 0.75 : 0.7;
  return {
    verdict: best.score >= closeAt ? 'close' : 'wrong',
    heard,
    matched: key(best.target),
    score: Math.max(0, best.score),
  };
}
