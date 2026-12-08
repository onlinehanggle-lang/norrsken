// Lexicon loading and the form → word index used by the validator.
import { listFiles, normalize, readJsonl, rel } from './common.mjs';

/**
 * Grammatical tags of inflected forms. A form whose tag isn't unlocked yet by an earlier
 * (or the current) grammar lesson may not appear in a lesson's Swedish.
 */
export const FORM_TAGS = {
  noun: { sg: null, sgDef: 'nn.def', pl: 'nn.pl', plDef: 'nn.pldef', gen: 'nn.gen' },
  verb: {
    inf: 'vb.inf',
    pres: 'vb.pres',
    pret: 'vb.pret',
    sup: 'vb.sup',
    imp: 'vb.imp',
    presPart: 'vb.prespart',
    pastPart: 'vb.part',
    pass: 'vb.pass',
    presPass: 'vb.pass',
  },
  adj: { utr: null, neu: 'adj.agr', pl: 'adj.agr', def: 'adj.def', comp: 'adj.comp', sup: 'adj.comp', supDef: 'adj.comp' },
  // mycket → mer/mest, gärna → hellre/helst, länge → längre/längst: comparatives wait for G31 too.
  adv: { comp: 'adj.comp', sup: 'adj.comp' },
  pron: { comp: 'adj.comp', sup: 'adj.comp' },
};

/** Lexicon folder; NORRSKEN_LEXICON_DIR points elsewhere for local UI tests. */
export const LEXICON_DIR = process.env.NORRSKEN_LEXICON_DIR ?? rel('content-src', 'lexicon');

/** Detail files: <lexicon>/{details,mnemonics}/*.jsonl (one file per level or batch). */
export function detailFiles() {
  return [
    ...listFiles(`${LEXICON_DIR}/details`, /\.jsonl$/),
    ...listFiles(`${LEXICON_DIR}/mnemonics`, /\.jsonl$/),
  ];
}

/** Load ranked.jsonl, then merge every detail/mnemonic line into its word (later files win). */
export function loadLexicon() {
  const ranked = readJsonl(`${LEXICON_DIR}/ranked.jsonl`);
  const byId = new Map(ranked.map((w) => [w.id, { ...w }]));
  for (const file of detailFiles()) {
    for (const d of readJsonl(file)) {
      const w = byId.get(d.id);
      if (!w) {
        console.warn(`! ${file.split(/[\\/]/).slice(-2).join('/')}: unknown word id "${d.id}"`);
        continue;
      }
      Object.assign(w, d);
    }
  }
  return byId;
}

/** Split "a, b | c" lists of alternative forms. */
function forms(value) {
  return String(value)
    .split(/[,|/]/)
    .map((s) => s.replace(/^\(?att\)?\s+/, '').trim())
    .filter(Boolean);
}

/**
 * Index every known form: normalized form → [{ id, tag }].
 * The lemma itself is tagged 'vb.inf' for verbs (it's the infinitive), untagged otherwise.
 */
export function buildFormIndex(lexicon) {
  const index = new Map();
  const add = (form, id, tag) => {
    const k = normalize(form);
    if (!k) return;
    const list = index.get(k) ?? [];
    if (!list.some((x) => x.id === id && x.tag === tag)) list.push({ id, tag });
    index.set(k, list);
  };
  for (const w of lexicon.values()) {
    const lemmaTag = w.pos === 'verb' ? 'vb.inf' : null;
    // Multi-word lemmas (tycka om) are matched as phrases, not single tokens.
    if (!w.lemma.includes(' ')) add(w.lemma, w.id, lemmaTag);
    const tags = FORM_TAGS[w.pos] ?? {};
    for (const [key, value] of Object.entries(w.forms ?? {})) {
      for (const f of forms(value)) {
        if (f.includes(' ')) continue;
        add(f, w.id, key in tags ? tags[key] : null);
      }
    }
    for (const a of w.altForms ?? []) add(a, w.id, null);
  }
  return index;
}

export function phraseWords(lexicon) {
  return [...lexicon.values()].filter((w) => w.lemma.includes(' ')).map((w) => ({ id: w.id, words: normalize(w.lemma).split(' ') }));
}
