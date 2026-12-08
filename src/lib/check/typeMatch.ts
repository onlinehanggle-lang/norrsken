// Grades a typed Swedish answer. Checks run in this order:
//  1 exact → right · 2 only å/ä/ö differ → almost · 3 missing article / en↔ett swapped → almost
//  4 another real word or form → wrong · 5 small typo → almost · 6 same words, wrong order → wrong

import { normalize, stripDiacritics, tokenize } from './normalize';
import { expandAll } from './variants';
import { charDiff, editDistance, type DiffPart } from './distance';

export interface TypeCheckInput {
  accepted: string[];
  input: string;
  userVariants?: string[];
  /** True if the (normalized) token is a known Swedish word form, e.g. "katten". */
  isKnownForm?: (token: string) => boolean;
}

export type TypeReason =
  | 'exact'
  | 'diacritics'
  | 'article'
  | 'gender'
  | 'otherForm'
  | 'typo'
  | 'order'
  | 'wrong'
  | 'empty';

export interface TypeCheckResult {
  verdict: 'right' | 'almost' | 'wrong';
  reason: TypeReason;
  /** The accepted answer closest to what was typed. */
  expected: string;
  diff: DiffPart[];
}

const ARTICLES = new Set(['en', 'ett']);

/** Allowed edit distance for a typo, measured on text without diacritics. */
export function typoAllowance(target: string): number {
  const len = [...target].length;
  if (target.includes(' ')) return Math.max(1, Math.floor(len / 8));
  if (len <= 3) return 0;
  if (len <= 7) return 1;
  return 2;
}

function sortedTokens(s: string): string {
  return tokenize(s).slice().sort().join(' ');
}

export function checkTyped(inp: TypeCheckInput): TypeCheckResult {
  const raw = normalize(inp.input);
  const targets = expandAll([...inp.accepted, ...(inp.userVariants ?? [])])
    .map(normalize)
    .filter(Boolean);
  if (!targets.length) targets.push('');

  const closest = targets.reduce(
    (acc, t) => {
      const d = editDistance(stripDiacritics(raw), stripDiacritics(t));
      return d < acc.d ? { t, d } : acc;
    },
    { t: targets[0], d: Infinity },
  ).t;
  const result = (verdict: TypeCheckResult['verdict'], reason: TypeReason, expected = closest): TypeCheckResult => ({
    verdict,
    reason,
    expected,
    diff: raw ? charDiff(raw, expected) : [],
  });

  if (!raw) return result('wrong', 'empty', targets[0]);
  if (targets.includes(raw)) return result('right', 'exact', raw);

  const rawPlain = stripDiacritics(raw);
  for (const t of targets) {
    if (stripDiacritics(t) === rawPlain) return result('almost', 'diacritics', t);
  }

  for (const t of targets) {
    const tt = tokenize(t);
    if (!ARTICLES.has(tt[0]) || tt.length < 2) continue;
    const rest = tt.slice(1).join(' ');
    if (raw === rest || rawPlain === stripDiacritics(rest)) return result('almost', 'article', t);
    const swapped = `${tt[0] === 'en' ? 'ett' : 'en'} ${rest}`;
    if (raw === swapped || rawPlain === stripDiacritics(swapped)) return result('almost', 'gender', t);
  }

  const rawTokens = tokenize(raw);
  if (inp.isKnownForm && rawTokens.length === 1) {
    const singleTargets = targets.filter((t) => tokenize(t).filter((x) => !ARTICLES.has(x)).length === 1);
    if (singleTargets.length && inp.isKnownForm(raw)) return result('wrong', 'otherForm');
  }

  // In a sentence, compare word by word with each answer of the same length.
  if (rawTokens.length > 1) {
    for (const t of targets) {
      const tt = tokenize(t);
      if (tt.length !== rawTokens.length) continue;
      const swaps = rawTokens
        .map((x, i) => [x, tt[i]] as const)
        .filter(([x, y]) => stripDiacritics(x) !== stripDiacritics(y));
      if (!swaps.length) continue;
      // Only en ↔ ett differs ("Jag har en hus"): like a single word with the wrong gender.
      if (swaps.every(([x, y]) => ARTICLES.has(x) && ARTICLES.has(y))) return result('almost', 'gender', t);
      // A swap to another real word is a grammar mistake, not a typo, even when it's one letter:
      // "Det är stor" for "Den är stor", "Pappa är inte här" for "Pappan är inte här".
      const typoClose = editDistance(rawPlain, stripDiacritics(t)) <= typoAllowance(t);
      if (typoClose && inp.isKnownForm && swaps.some(([x]) => inp.isKnownForm!(x))) return result('wrong', 'otherForm', t);
    }
  }

  for (const t of targets) {
    if (editDistance(rawPlain, stripDiacritics(t)) <= typoAllowance(t)) return result('almost', 'typo', t);
  }

  if (rawTokens.length > 1) {
    const sorted = sortedTokens(raw);
    for (const t of targets) {
      if (sortedTokens(t) === sorted) return result('wrong', 'order', t);
    }
  }

  return result('wrong', 'wrong');
}
