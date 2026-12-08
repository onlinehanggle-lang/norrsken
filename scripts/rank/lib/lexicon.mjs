// Item (lexeme) formation, form index and subtitle attribution.
import { slugify } from './util.mjs';
import { generateForms, adjNeuter } from './morph.mjs';

export const keyOf = (lemma, pos, sense) => (sense ? `${lemma}|${pos}|${sense}` : `${lemma}|${pos}`);
export const lemmaOfKey = (key) => key.split('|')[0];
export const posOfKey = (key) => key.split('|')[1];

export class Lexicon {
  constructor(cfg) {
    this.cfg = cfg;
    this.items = new Map(); // key -> item
    this.mergeMap = new Map();
    this.byId = new Map();
  }

  resolveKey(key) {
    let k = key;
    const seen = new Set();
    while (this.mergeMap.has(k) && !seen.has(k)) {
      seen.add(k);
      k = this.mergeMap.get(k);
    }
    return k;
  }

  item(key) {
    let it = this.items.get(key);
    if (!it) {
      const [lemma, pos, sense] = key.split('|');
      it = {
        key, lemma, pos, sense: sense || null, gender: null, genderSource: null,
        mwe: lemma.includes(' '), records: [], origKeys: new Set(), mergedFrom: new Set(),
        flags: new Set(), register: null, includeReason: null, proper: false,
      };
      this.items.set(key, it);
    }
    return it;
  }

  recordKey(r) {
    let sense = null;
    const gs = this.cfg.genderSenses[r.lemma];
    if (r.pos === 'noun' && gs) sense = (r.gender && gs[r.gender]) || gs.default || null;
    return keyOf(r.lemma, r.pos, sense);
  }

  addRecords(recs) {
    for (const r of recs) {
      const k0 = this.recordKey(r);
      const k = this.resolveKey(k0);
      const it = this.item(k);
      it.records.push(r);
      it.origKeys.add(k0);
      if (k0 !== k) it.mergedFrom.add(k0);
    }
  }

  finalizeGender() {
    for (const it of this.items.values()) {
      if (it.pos !== 'noun') continue;
      const w = { en: 0, ett: 0 };
      for (const r of it.records) {
        if (!r.gender) continue;
        const f = r.src === 'kelly' ? (r.wpm || 0.5) : (r.freq || 0.5);
        w[r.gender] += f;
      }
      if (w.en || w.ett) {
        it.gender = w.ett > w.en ? 'ett' : 'en';
        it.genderSource = 'sources';
        if (w.en && w.ett) it.genderConflict = { en: w.en, ett: w.ett };
      }
    }
  }

  // Kelly wpm sum and SVALex per-million sum, with source splits applied.
  kellyValue(it) {
    let s = 0;
    let any = false;
    for (const r of it.records) if (r.src === 'kelly' && r.wpm) { s += r.wpm; any = true; }
    return any ? s : null;
  }

  svalexValue(it) {
    let s = 0;
    let any = false;
    for (const r of it.records) if (r.src === 'svalex' && r.freq) { s += r.freq; any = true; }
    return any ? s : null;
  }

  ksWeight(it) {
    return (this.kellyValue(it) || 0) + (this.svalexValue(it) || 0);
  }
}

// ---------------------------------------------------------------- rule-based merges
// Same-lemma POS splits that are one word for a learner are merged by rule;
// curated merges (overrides.jsonl) always win. Returns the list of planned merges.
export function autoMerges(lex, recs, irr, keepSeparate) {
  const weight = new Map();
  for (const r of recs) {
    const k = lex.recordKey(r);
    weight.set(k, (weight.get(k) || 0) + (r.wpm || 0) + (r.freq || 0));
  }
  const byLemma = new Map();
  for (const k of weight.keys()) {
    const [lemma, pos, sense] = k.split('|');
    if (sense) continue;
    if (!byLemma.has(lemma)) byLemma.set(lemma, new Map());
    byLemma.get(lemma).set(pos, k);
  }
  const planned = new Map();
  const log = [];
  const busy = (k) => lex.mergeMap.has(k) || planned.has(k);
  const follow = (k) => {
    const seen = new Set();
    while ((lex.mergeMap.has(k) || planned.has(k)) && !seen.has(k)) {
      seen.add(k);
      k = lex.mergeMap.get(k) || planned.get(k);
    }
    return k;
  };
  const plan = (from, into, rule) => {
    if (!from || !into || from === into || busy(from)) return;
    if (follow(into) === from) return; // would undo a curated merge (cycle)
    planned.set(from, into);
    log.push({ from, into: follow(into), rule });
  };
  const keepAA = new Set(keepSeparate.advAdj || []);
  const keepT = new Set(keepSeparate.tAdverbs || []);
  const keepPP = new Set(keepSeparate.prepAdv || []);
  for (const [lemma, m] of byLemma) {
    if (m.has('prep') && !keepPP.has(lemma)) for (const p of ['adv', 'particle']) plan(m.get(p), m.get('prep'), 'preposition/adverb-particle split');
    if (m.has('det') && m.has('pron')) plan(m.get('det'), m.get('pron'), 'pronoun/determiner split');
    if (m.has('particle') && m.has('adv')) {
      const a = m.get('adv');
      const p = m.get('particle');
      if ((weight.get(a) || 0) > (weight.get(p) || 0)) plan(p, a, 'particle/adverb split');
      else plan(a, p, 'particle/adverb split');
    }
    if (m.has('subj') && m.has('conj')) {
      const s = m.get('subj');
      const c = m.get('conj');
      if ((weight.get(s) || 0) > (weight.get(c) || 0)) plan(c, s, 'conjunction/subjunction split');
      else plan(s, c, 'conjunction/subjunction split');
    }
    if (m.has('adv') && m.has('adj') && !keepAA.has(lemma)) plan(m.get('adv'), m.get('adj'), 'adjective/adverb split');
  }
  // fold -t adverbs into their adjective (snabbt -> snabb) unless the meaning shifted
  const neuter = new Map();
  for (const [lemma, m] of byLemma) {
    if (!m.has('adj')) continue;
    const n = adjNeuter(lemma, irr.byKey.get(`${lemma}|adj`));
    if (n && n !== lemma && !neuter.has(n)) neuter.set(n, m.get('adj'));
  }
  for (const [lemma, m] of byLemma) {
    if (!m.has('adv') || !/t$/.test(lemma) || keepT.has(lemma)) continue;
    if (neuter.has(lemma)) plan(m.get('adv'), neuter.get(lemma), '-t adverb folded into adjective');
  }
  for (const [from, into] of planned) lex.mergeMap.set(from, into);
  return log;
}

// ---------------------------------------------------------------- ids
export function assignIds(lex, poolKeys, idsCfg) {
  const byLemma = new Map();
  for (const k of poolKeys) {
    const it = lex.items.get(k);
    if (!byLemma.has(it.lemma)) byLemma.set(it.lemma, []);
    byLemma.get(it.lemma).push(it);
  }
  const used = new Map();
  const auto = [];
  // pool items first: pinned id, else plain slug, else slug~sense/pos for homographs
  for (const k of poolKeys) {
    const it = lex.items.get(k);
    let id = idsCfg[it.key];
    if (!id) {
      const group = byLemma.get(it.lemma) || [it];
      id = slugify(it.lemma);
      if (group.length > 1 || it.sense) {
        id += '~' + (it.sense || it.pos);
        auto.push(it.key);
      }
    }
    if (used.has(id)) throw new Error(`duplicate id ${id}: ${used.get(id)} vs ${it.key}`);
    used.set(id, it.key);
    it.id = id;
  }
  // items outside the pool get ids that never collide with pool ids
  for (const it of lex.items.values()) {
    if (poolKeys.has(it.key)) continue;
    let id = idsCfg[it.key] || slugify(it.lemma);
    if (used.has(id)) id = slugify(it.lemma) + '~' + (it.sense || it.pos);
    let n = 2;
    const base = id;
    while (used.has(id)) id = `${base}~${n++}`;
    used.set(id, it.key);
    it.id = id;
  }
  lex.byId = new Map([...lex.items.values()].filter((it) => poolKeys.has(it.key)).map((it) => [it.id, it]));
  lex.byIdAll = new Map([...lex.items.values()].map((it) => [it.id, it]));
  return auto;
}

export function resolveRef(lex, ref) {
  if (ref.includes('|')) {
    const k = lex.resolveKey(ref);
    return lex.items.get(k) || null;
  }
  return lex.byId.get(ref) || (lex.byIdAll && lex.byIdAll.get(ref)) || null;
}

// ---------------------------------------------------------------- forms
export function buildFormIndex(lex, irr, ev, variants, poolKeys) {
  const index = new Map(); // form -> [{key, tier, tag}]
  // lemmas of pool items: a generated noun inflection equal to one of them is low-confidence
  const lemmaSet = new Set([...poolKeys].map((k) => lex.items.get(k).lemma));
  const push = (form, key, tier, tag) => {
    if (!index.has(form)) index.set(form, []);
    const arr = index.get(form);
    const prev = arr.find((c) => c.key === key);
    if (prev) { if (tier < prev.tier) { prev.tier = tier; prev.tag = tag; } return; }
    arr.push({ key, tier, tag });
  };
  // Pass A: every form any item could produce (all tiers, all paradigm alternatives).
  const claimed = new Map();
  for (const it of lex.items.values()) {
    for (const form of generateForms(it, () => 0, irr).keys()) {
      if (!claimed.has(form)) claimed.set(form, new Set());
      claimed.get(form).add(it.key);
    }
  }
  // Pass B: paradigm evidence for an item ignores forms that another item could also produce
  // (so the verb "sätter" is not evidence for an -er plural of the noun "sätt").
  for (const it of lex.items.values()) {
    if (it.noForms) continue;
    const evItem = (f) => {
      const c = claimed.get(f);
      if (c && (c.size > 1 || !c.has(it.key))) return 0;
      return ev(f);
    };
    evItem.raw = ev;
    const forms = generateForms(it, evItem, irr);
    it.forms = forms;
    const inPool = poolKeys.has(it.key);
    for (const [form, { tier, tag }] of forms) {
      let t = tier;
      // a generated noun inflection that is another lemma's base form is low-confidence (musik -> "musiker")
      if (it.pos === 'noun' && tier === 2 && tag !== 'table' && form !== it.lemma && lemmaSet.has(form)) t = 3;
      // items outside the candidate pool (rare in Kelly and SVALex) never outrank pool items
      if (!inPool) t = Math.max(t, 3);
      push(form, it.key, t, tag);
    }
  }
  for (const v of variants) {
    const targets = Array.isArray(v.to) ? v.to : [v.to];
    for (const t of targets) {
      const k = lex.resolveKey(t);
      if (!lex.items.has(k)) throw new Error(`variant ${v.form}: unknown target ${t}`);
      push(v.form, k, 2, 'variant');
    }
  }
  return index;
}

// Attribute subtitle counts to items. Returns {counts: Map(key->count), unmapped, ambiguous}
export function attribute(lex, index, subsCounts, formSplits, weightOf) {
  const counts = new Map();
  const add = (k, n) => counts.set(k, (counts.get(k) || 0) + n);
  const unmapped = [];
  const ambiguous = [];
  const allAmbiguous = [];
  const dropped = new Map();
  for (const [form, n] of subsCounts) {
    const split = formSplits[form];
    const all = index.get(form) || [];
    if (all.length > 1 || split) allAmbiguous.push({ form, n, how: split ? 'hand' : null, cands: all.map((c) => `${c.key}:${c.tier}`) });
    if (split) {
      const tot = Object.values(split).reduce((a, b) => a + b, 0);
      for (const [ref, w] of Object.entries(split)) {
        if (ref.startsWith('_')) { dropped.set(ref, (dropped.get(ref) || 0) + (n * w) / tot); continue; }
        const it = resolveRef(lex, ref);
        if (!it) throw new Error(`form_splits ${form}: unknown target ${ref}`);
        add(it.key, (n * w) / tot);
      }
      continue;
    }
    let cands = index.get(form);
    if (!cands) { unmapped.push([form, n]); continue; }
    const best = Math.min(...cands.map((c) => c.tier));
    if (best <= 2) cands = cands.filter((c) => c.tier <= 2);
    if (all.length > 1) allAmbiguous[allAmbiguous.length - 1].how = cands.length === 1 ? `tier->${cands[0].key}` : 'proportional';
    if (cands.length === 1) { add(cands[0].key, n); continue; }
    const ws = cands.map((c) => weightOf(lex.items.get(c.key)));
    const tot = ws.reduce((a, b) => a + b, 0);
    const shares = cands.map((c, i) => (tot > 0 ? ws[i] / tot : 1 / cands.length));
    cands.forEach((c, i) => add(c.key, n * shares[i]));
    ambiguous.push({ form, n, cands: cands.map((c, i) => ({ key: c.key, tier: c.tier, share: shares[i] })) });
  }
  return { counts, unmapped, ambiguous, allAmbiguous, dropped };
}
