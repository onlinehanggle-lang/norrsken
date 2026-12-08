// The "only what you've been taught" rule.
//
// Swedish text is written plainly. Annotations are only needed where the automatic lookup
// can't decide or a word is used in a special way:
//   Var@var~where bor du?      form@wordId     – force the word
//   Jag [tycker om]@tycka_om   [words]@wordId  – multi-word item
//   Hon heter @name:Anna.      a name (never checked)
//   skol+barn                  a compound of known parts
// Digits are always allowed.

import { normalize } from './common.mjs';
import { buildFormIndex } from './lexicon.mjs';

export function stripAnnotations(s) {
  return String(s)
    .replace(/\[([^\]]+)\]@[\w~.:-]+/g, '$1')
    .replace(/@name:(\S+)/g, '$1')
    .replace(/(\S+?)@[\w~.:-]+/g, '$1')
    .replace(/(\p{L})\+(\p{L})/gu, '$1$2');
}

/** Pulls [[…]] Swedish spans out of markdown text. */
export function swedishInMarkdown(md) {
  const out = [];
  String(md ?? '').replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, text, say) => {
    out.push(say ?? text);
    return '';
  });
  return out;
}

export function makeAnalyzer(lexicon) {
  const index = buildFormIndex(lexicon);
  const lemmaStarts = [...lexicon.values()].map((w) => normalize(w.lemma)).filter(Boolean);

  /**
   * Tokens of a Swedish text with their candidate words:
   * [{ token, cands: [{id, tag}] }]. Unknown tokens have cands = [].
   */
  function analyze(sv) {
    const tokens = [];
    let s = String(sv);
    s = s.replace(/@name:\S+/g, ' ');
    s = s.replace(/\[([^\]]+)\]@([\w~.-]+)/g, (_m, words, id) => {
      tokens.push({ token: normalize(words), cands: lexicon.has(id) ? [{ id, tag: null }] : [], forced: id });
      return ' ';
    });
    s = s.replace(/(\S+?)@([\w~.-]+)/g, (_m, form, id) => {
      const k = normalize(form);
      const c = (index.get(k) ?? []).filter((x) => x.id === id);
      tokens.push({ token: k, cands: c.length ? c : lexicon.has(id) ? [{ id, tag: null }] : [], forced: id });
      return ' ';
    });
    s = s.replace(/(\p{L}+)\+(\p{L}+)/gu, (_m, a, b) => {
      for (const part of [a, b]) {
        const k = normalize(part);
        let cands = index.get(k) ?? [];
        if (!cands.length) {
          // linking forms: skol(a), fotbolls(s)…
          const lemma = lemmaStarts.find((l) => l.startsWith(k) || k.startsWith(l));
          if (lemma) cands = index.get(lemma) ?? [];
        }
        tokens.push({ token: k, cands });
      }
      return ' ';
    });
    for (const t of normalize(s).split(' ').filter(Boolean)) {
      if (/^\d+([:.]\d+)?$/.test(t) || /^\d+:?[ae]$/.test(t)) continue;
      tokens.push({ token: t, cands: index.get(t) ?? [] });
    }
    return tokens;
  }
  return { analyze, index };
}

/**
 * Level at which a text becomes valid: every token needs a candidate whose word is
 * introduced and whose form tag is unlocked. Infinity if a token is unknown.
 */
export function minLevelOf(tokens, wordLevel, tagLevel) {
  let max = 0;
  for (const t of tokens) {
    let best = Infinity;
    for (const c of t.cands) {
      const wl = wordLevel.get(c.id) ?? Infinity;
      const tl = c.tag ? (tagLevel.get(c.tag) ?? Infinity) : 0;
      best = Math.min(best, Math.max(wl, tl));
    }
    max = Math.max(max, best);
  }
  return max;
}

/** Human-readable problems of a text at a level. */
export function problemsAt(tokens, level, wordLevel, tagLevel) {
  const problems = [];
  for (const t of tokens) {
    if (!t.cands.length) {
      problems.push(`unknown word “${t.token}”${t.forced ? ` (@${t.forced})` : ''}`);
      continue;
    }
    const known = t.cands.filter((c) => (wordLevel.get(c.id) ?? Infinity) <= level);
    if (!known.length) {
      const when = Math.min(...t.cands.map((c) => wordLevel.get(c.id) ?? Infinity));
      problems.push(`“${t.token}” isn’t taught yet (${t.cands.map((c) => c.id).join('/')}${Number.isFinite(when) ? `, level ${when}` : ', not in any level'})`);
      continue;
    }
    if (!known.some((c) => !c.tag || (tagLevel.get(c.tag) ?? Infinity) <= level)) {
      problems.push(`form “${t.token}” (${known.map((c) => c.tag).join('/')}) isn’t taught yet`);
    }
  }
  return problems;
}
