#!/usr/bin/env node
// Builds the ranked Swedish vocabulary list from the raw sources plus curation/*.
//
//   node scripts/rank/build.mjs          -> data/derived/candidates.jsonl,
//                                           data/derived/ranking-report.md,
//                                           content-src/lexicon/ranked.jsonl
//   node scripts/rank/build.mjs --diag   -> also data/derived/diag/*.tsv
//
// Node built-ins only. Deterministic: same inputs + curation => same output.
import fs from 'node:fs';
import { P, readJson, readJsonl, readTsv, writeText, writeJsonl, median, round, log10, slugify, COARSE_POS } from './lib/util.mjs';
import { parseKelly, parseSvalex, parseSubs, LEVELS } from './lib/sources.mjs';
import { cleanKelly, cleanSvalex, cleanSubs } from './lib/clean.mjs';
import { Lexicon, keyOf, assignIds, resolveRef, buildFormIndex, attribute, autoMerges } from './lib/lexicon.mjs';
import { writeOutputs } from './lib/output.mjs';

const ARGS = new Set(process.argv.slice(2));
const DIAG = ARGS.has('--diag');
const t0 = Date.now();
const say = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);

// ------------------------------------------------------------------ config
const PARAMS = {
  poolTopN: 6000,
  weights: { subs: 0.45, kelly: 0.30, svalex: 0.25 },
  clip: 0.7,
  singleSourcePenalty: 0.2,
  svalexFullBooks: 5,
  tieWindow: 0.05,
  spikeRatio: 5,
  listSize: 3000,
  reserve: 200,
};

// ------------------------------------------------------------------ curation
const fixes = readJson('curation/source_fixes.json');
const irregular = readJson('curation/irregular.json');
const variantsCfg = readJson('curation/variants.json');
const formSplits = readJson('curation/form_splits.json');
const sensesCfg = readJson('curation/senses.json');
const mweCfg = readJson('curation/mwe_whitelist.json');
const overrides = readJsonl('curation/overrides.jsonl');
for (const o of overrides) {
  if (!['exclude', 'include', 'merge', 'split', 'setPos', 'setGender', 'rerank'].includes(o.action)) throw new Error(`bad override action ${JSON.stringify(o)}`);
  if (!o.id) throw new Error(`override without id ${JSON.stringify(o)}`);
}
const delete_ = (k) => k.startsWith('_');
delete formSplits._doc;
for (const k of Object.keys(formSplits)) if (delete_(k)) delete formSplits[k];

// ------------------------------------------------------------------ sources
const cleanLog = [];
const kellyRows = parseKelly();
const svalex = parseSvalex();
const subsRaw = parseSubs();
say(`parsed Kelly ${kellyRows.length}, SVALex ${svalex.rows.length} (${svalex.nBooksTotal} books), subtitles ${subsRaw.counts.size} forms / ${subsRaw.total} tokens`);
const kRecs = cleanKelly(kellyRows, fixes, cleanLog);
const sRecs = cleanSvalex(svalex.rows, fixes, cleanLog);
say(`cleaned: Kelly ${kRecs.length} records, SVALex ${sRecs.length} records`);

// ------------------------------------------------------------------ lexicon
const lex = new Lexicon({ genderSenses: sensesCfg.genderSenses || {} });
for (const o of overrides) {
  if (o.action === 'merge' && o.id.includes('|')) lex.mergeMap.set(o.id, o.into);
  if (o.action === 'setPos' && o.id.includes('|')) {
    const [l, , s] = o.id.split('|');
    lex.mergeMap.set(o.id, keyOf(o.lemma || l, o.pos, s));
  }
}
const rawIrr = { byKey: new Map(Object.entries(irregular.forms)), verbs: new Map(Object.entries(irregular.verbs)) };
const autoMergeLog = autoMerges(lex, [...kRecs, ...sRecs], rawIrr, sensesCfg.keepSeparate || {});
say(`rule-based merges: ${autoMergeLog.length}`);
lex.addRecords(kRecs);
lex.addRecords(sRecs);
// items created by curation (spoken additions, split targets)
for (const o of overrides) {
  if (o.action === 'include' && o.id.includes('|')) {
    const it = lex.item(lex.resolveKey(o.id));
    it.includeReason = o.reason || 'curated include';
    if (o.gender !== undefined) { it.gender = o.gender; it.genderSource = 'curation'; }
  }
  if (o.action === 'split') for (const t of [...(o.into || []), ...(o.drop || [])]) if (t.includes('|')) lex.item(lex.resolveKey(t));
}
for (const v of variantsCfg.variants) for (const t of [].concat(v.to)) lex.item(lex.resolveKey(t));
for (const k of Object.keys(mweCfg.keep)) lex.item(lex.resolveKey(k));
lex.finalizeGender();
for (const it of lex.items.values()) it.baseRecords = it.records.slice();
for (const it of lex.items.values()) if (it.lemma === 'Sverige') it.proper = true;
say(`lexicon: ${lex.items.size} items`);

// ------------------------------------------------------------------ pool
const pool = new Set();
const poolWhy = new Map();
const addPool = (k, why) => { pool.add(k); if (!poolWhy.has(k)) poolWhy.set(k, why); };
{
  const kTop = kRecs.filter((r) => r.wpm).sort((a, b) => b.wpm - a.wpm).slice(0, PARAMS.poolTopN);
  for (const r of kTop) addPool(lex.resolveKey(lex.recordKey(r)), 'kelly-top');
  const sTop = sRecs.filter((r) => r.freq).sort((a, b) => b.freq - a.freq).slice(0, PARAMS.poolTopN);
  for (const r of sTop) addPool(lex.resolveKey(lex.recordKey(r)), 'svalex-top');
  for (const it of lex.items.values()) if (it.includeReason) addPool(it.key, 'include');
  for (const k of Object.keys(mweCfg.keep)) addPool(lex.resolveKey(k), 'mwe-whitelist');
  for (const o of overrides) if (o.action === 'split') for (const t of [...(o.into || [])]) if (t.includes('|')) addPool(lex.resolveKey(t), 'split-target');
  for (const v of variantsCfg.variants) for (const t of [].concat(v.to)) addPool(lex.resolveKey(t), 'variant-target');
}
say(`candidate pool: ${pool.size} items`);

// ------------------------------------------------------------------ ids
const autoIds = assignIds(lex, pool, sensesCfg.ids || {});
if (autoIds.length) say(`${autoIds.length} pool homographs without pinned ids (auto ~pos suffix): ${autoIds.map((k) => `${k}=${lex.items.get(k).id}`).join(' ')}`);

// ------------------------------------------------------------------ forms + subtitles
const irr = { byKey: new Map(), verbs: new Map(Object.entries(irregular.verbs)) };
for (const [k, v] of Object.entries(irregular.forms)) irr.byKey.set(lex.resolveKey(k), v);
const ev = (f) => subsRaw.counts.get(f) || 0;
const variants = [...variantsCfg.variants];
for (const [k, v] of Object.entries(mweCfg.keep)) {
  for (const f of v.forms || []) variants.push({ form: f, to: k, register: 'multiword spelling' });
  if (v.subsProxy) lex.items.get(lex.resolveKey(k)).subsProxy = true;
}
const index = buildFormIndex(lex, irr, ev, variants, pool);
const subs = cleanSubs(subsRaw, fixes, (f) => index.has(f), cleanLog);
say(`form index: ${index.size} forms; subtitle cleaning`, subs.stats);

const splitsCfg = overrides.filter((o) => o.action === 'split');
function applySourceSplits(counts) {
  for (const it of lex.items.values()) { it.records = it.baseRecords.slice(); it.splitInfo = []; }
  for (const sp of splitsCfg) {
    const from = resolveRef(lex, sp.id);
    if (!from) throw new Error(`split: unknown ${sp.id}`);
    const sources = sp.source ? [sp.source] : ['kelly', 'svalex'];
    const targets = sp.into.map((r) => resolveRef(lex, r));
    const drops = (sp.drop || []).map((r) => resolveRef(lex, r));
    targets.concat(drops).forEach((t, i) => { if (!t) throw new Error(`split ${sp.id}: unknown target ${[...sp.into, ...(sp.drop || [])][i]}`); });
    for (const src of sources) {
      const recs = from.records.filter((r) => r.src === src && (src === 'kelly' ? r.wpm : r.freq));
      if (!recs.length) continue;
      from.records = from.records.filter((r) => !(r.src === src && (src === 'kelly' ? r.wpm : r.freq)));
      const total = recs.reduce((a, r) => a + (src === 'kelly' ? r.wpm : r.freq), 0);
      const books = {};
      for (const r of recs) for (const [b, c] of Object.entries(r.books || {})) books[b] = (books[b] || 0) + c;
      const all = [...targets, ...drops];
      const ws = sp.by === 'subs' ? all.map((t) => counts.get(t.key) || 0) : all.map((t, i) => (sp.weights || {})[[...sp.into, ...(sp.drop || [])][i]] || 0);
      const tot = ws.reduce((a, b) => a + b, 0) || 1;
      targets.forEach((t, i) => {
        const share = ws[i] / tot;
        if (share <= 0) return;
        const rec = { src, lemma: t.lemma, pos: t.pos, synthetic: true, splitFrom: from.key, share };
        if (src === 'kelly') rec.wpm = total * share;
        else { rec.freq = total * share; rec.books = books; rec.nBooks = Object.keys(books).length; }
        t.records.push(rec);
        t.splitInfo.push(`${src} ${Math.round(share * 100)}% of ${from.key}`);
      });
      from.splitInfo.push(`${src} redistributed (${sp.reason || ''})`);
    }
  }
}

applySourceSplits(new Map());
let att = attribute(lex, index, subs.counts, formSplits, (it) => lex.ksWeight(it));
applySourceSplits(att.counts);
att = attribute(lex, index, subs.counts, formSplits, (it) => lex.ksWeight(it));
applySourceSplits(att.counts);
const subsCounts = att.counts;
say(`subtitle attribution: ${att.unmapped.length} unmapped forms, ${att.ambiguous.length} default-split ambiguous forms`);

// ------------------------------------------------------------------ overrides by id (after ids)
for (const o of overrides) {
  if (o.action === 'include' && !o.id.includes('|')) {
    const it = resolveRef(lex, o.id);
    if (!it) throw new Error(`include: unknown ${o.id}`);
    it.includeReason = o.reason || 'curated include';
  }
}
for (const o of overrides) {
  if (o.action !== 'setGender') continue;
  const it = resolveRef(lex, o.id);
  if (!it) throw new Error(`setGender: unknown ${o.id}`);
  it.gender = o.gender ?? null;
  it.genderSource = 'curation';
  if (o.pluraliaTantum) it.pluraliaTantum = true;
}

// ------------------------------------------------------------------ scoring
const N = subsRaw.total;
const items = [...pool].map((k) => lex.items.get(k));
for (const it of items) {
  const kv = lex.kellyValue(it);
  const sv = lex.svalexValue(it);
  const tc = subsCounts.get(it.key) || 0;
  it.raw = { kellyWpm: kv, svalexPm: sv, subsCount: Math.round(tc), subsPm: tc ? (tc / N) * 1e6 : null };
  it.val = {
    kelly: kv ? log10(kv) : null,
    svalex: sv ? log10(sv) : null,
    // multiword items have no subtitle value by design, unless a unique one-word form is a full proxy
    subs: it.mwe && !it.subsProxy ? null : tc > 0 ? log10((tc / N) * 1e6) : null,
  };
  // SVALex books (union over SVALex records)
  const books = {};
  for (const r of it.records) if (r.src === 'svalex' && r.freq) for (const [b, c] of Object.entries(r.books || {})) books[b] = (books[b] || 0) + c;
  it.books = books;
  it.nBooks = Object.keys(books).length;
  const lvl = { a1: 0, a2: 0, b1: 0, b2: 0, c1: 0 };
  for (const b of Object.keys(books)) lvl[b.slice(0, 2).toLowerCase()] += 1;
  it.levelBooks = lvl;
  it.svalexLevel = LEVELS.find((l) => lvl[l] >= 2) || null;
  it.svalexLevelIdx = it.svalexLevel ? LEVELS.indexOf(it.svalexLevel) : 9;
}
// alignment: shift each source so the medians over shared lemmas coincide
const shared = items.filter((it) => it.val.kelly !== null && it.val.svalex !== null && it.val.subs !== null);
const med = {
  kelly: median(shared.map((it) => it.val.kelly)),
  svalex: median(shared.map((it) => it.val.svalex)),
  subs: median(shared.map((it) => it.val.subs)),
};
const target = (med.kelly + med.svalex + med.subs) / 3;
const shift = { kelly: target - med.kelly, svalex: target - med.svalex, subs: target - med.subs };
say(`alignment over ${shared.length} shared lemmas; medians`, med, 'shifts', shift);

const reranks = new Map();
for (const o of overrides) if (o.action === 'rerank') {
  const it = resolveRef(lex, o.id);
  if (!it) throw new Error(`rerank: unknown ${o.id}`);
  reranks.set(it.key, o);
}

for (const it of items) {
  const a = {};
  for (const s of ['subs', 'kelly', 'svalex']) a[s] = it.val[s] === null ? null : it.val[s] + shift[s];
  it.aligned = a;
  const present = Object.keys(a).filter((s) => a[s] !== null);
  const m = median(present.map((s) => a[s]));
  it.medianAll = m;
  const clipped = {};
  for (const s of present) clipped[s] = Math.max(m - PARAMS.clip, Math.min(m + PARAMS.clip, a[s]));
  it.clipped = clipped;
  let wsum = 0;
  let acc = 0;
  for (const s of present) {
    let w = PARAMS.weights[s];
    if (s === 'svalex') w *= Math.min(1, it.nBooks / PARAMS.svalexFullBooks);
    if (w <= 0) continue;
    wsum += w;
    acc += w * clipped[s];
  }
  let score = wsum > 0 ? acc / wsum : (present.length ? clipped[present[0]] : -9);
  if (present.length === 1) { score -= PARAMS.singleSourcePenalty; it.flags.add('single_source'); }
  if (present.length === 0) { score = -9; it.flags.add('no_frequency'); }
  if (a.kelly !== null && present.length >= 2 && a.kelly - m >= Math.log10(PARAMS.spikeRatio) - 1e-9) it.flags.add('kelly_spike');
  it.baseScore = score;
  const rr = reranks.get(it.key);
  if (rr) {
    if (typeof rr.score === 'number') score = rr.score;
    if (typeof rr.delta === 'number') score += rr.delta;
    if (typeof rr.score === 'number' || typeof rr.delta === 'number') it.flags.add('reranked');
    it.rerank = rr;
  }
  it.score = score;
}

// ------------------------------------------------------------------ exclusions
const excludes = new Map();
for (const o of overrides) if (o.action === 'exclude') {
  const it = resolveRef(lex, o.id);
  if (!it) throw new Error(`exclude: unknown ${o.id}`);
  excludes.set(it.key, o.reason || 'curated exclude');
}
for (const it of items) {
  if (excludes.has(it.key)) it.excluded = excludes.get(it.key);
  else if (it.mwe && !mweCfg.keep[it.key]) it.excluded = 'multiword item that is not on the idiomatic whitelist';
  else if (it.mwe && !it.excluded) it.flags.add('mwe');
}

// ------------------------------------------------------------------ register (from glosses) and flags
const glosses = loadGlosses();
for (const it of items) {
  const g = glosses.get(it.id);
  it.gloss = g || null;
  it.register = (g && g.register) || 'neutral';
  if (it.register !== 'neutral') it.flags.add('register');
  if (it.mergedFrom.size || it.origKeys.size > 1) it.flags.add('merged');
  if (it.splitInfo && it.splitInfo.length) it.flags.add('split');
  if (it.sense) it.flags.add('split');
  if (it.pluraliaTantum) it.flags.add('pluralia_tantum');
}

// ------------------------------------------------------------------ ranking
function rankList(list) {
  const r = list.slice().sort((x, y) => y.score - x.score || (x.key < y.key ? -1 : 1));
  // tiebreak: within 0.05, earlier SVALex level (>=2 books), then more books
  for (let i = 1; i < r.length; i++) {
    const x = r[i];
    let j = i;
    while (j > 0) {
      const y = r[j - 1];
      if (y.score - x.score >= PARAMS.tieWindow) break;
      const better = x.svalexLevelIdx < y.svalexLevelIdx || (x.svalexLevelIdx === y.svalexLevelIdx && x.nBooks > y.nBooks);
      if (!better) break;
      r[j] = y;
      j--;
    }
    r[j] = x;
  }
  return r;
}
let ranked = rankList(items.filter((it) => !it.excluded));
// maxRank reranks (core sets taught together, e.g. months, numbers): lift the item just
// inside the target rank, keeping the set's internal frequency order.
{
  const floors = [...reranks.entries()].filter(([, o]) => typeof o.maxRank === 'number').map(([k, o]) => ({ it: lex.items.get(k), max: o.maxRank }));
  const levels = [...new Set(floors.map((f) => f.max))].sort((a, b) => a - b);
  for (const max of levels) {
    const memberKeys = new Set(floors.filter((f) => f.max === max && !f.it.excluded).map((f) => f.it.key));
    const members = ranked.filter((it) => memberKeys.has(it.key)); // natural order
    const m = members.length;
    const pos = new Map(ranked.map((it, i) => [it.key, i + 1]));
    // members keep their order; the i-th member may sit no lower than max - (members after it)
    const target = new Map(members.map((it, i) => [it.key, Math.min(pos.get(it.key), max - (m - 1 - i))]));
    const others = ranked.filter((it) => !memberKeys.has(it.key));
    const slots = new Array(ranked.length).fill(null);
    for (const it of members) slots[target.get(it.key) - 1] = it;
    let oi = 0;
    for (let s = 0; s < slots.length; s++) if (!slots[s]) slots[s] = others[oi++];
    for (const it of members) {
      if (target.get(it.key) < pos.get(it.key)) {
        if (!it.liftedFrom) it.liftedFrom = pos.get(it.key);
        it.liftedTo = max;
        it.flags.add('reranked');
      }
    }
    ranked = slots;
    // displayed score of a lifted item = score of the next unlifted item below it
    for (let i = ranked.length - 1, below = null; i >= 0; i--) {
      const it = ranked[i];
      if (it.liftedTo === max && memberKeys.has(it.key) && below) it.score = Math.max(it.score, below.score);
      if (!(it.liftedTo === max && memberKeys.has(it.key))) below = it;
    }
  }
}
ranked.forEach((it, i) => { it.rank = i + 1; });
for (const it of ranked) if (it.rerank && typeof it.rerank.maxRank === 'number' && it.rank > it.rerank.maxRank) console.warn(`WARN ${it.id} rank ${it.rank} > maxRank ${it.rerank.maxRank}`);
for (const it of ranked) {
  if (it.svalexLevel === 'a1' && it.rank > 2500) it.flags.add('svalex_A1_but_rank_gt_2500');
  if (it.val.svalex === null && it.rank < 1000) it.flags.add('absent_svalex_rank_lt_1000');
}
say(`ranked ${ranked.length} items (${items.length - ranked.length} excluded)`);

// ------------------------------------------------------------------ outputs
writeOutputs({
  PARAMS, lex, items, ranked, pool, poolWhy, med, shift, shared, subs, subsRaw, att, cleanLog, overrides, variantsCfg,
  formSplits, mweCfg, autoIds, DIAG, say, kRecs, sRecs, svalex, autoMergeLog, glosses,
});
say('done');

// ------------------------------------------------------------------ helpers
function loadGlosses() {
  const m = new Map();
  const dir = P('curation');
  const files = fs.readdirSync(dir).filter((f) => /^glosses.*\.tsv$/.test(f)).sort();
  for (const f of files) {
    for (const row of readTsv(`curation/${f}`)) {
      if (!row.id) continue;
      if (m.has(row.id)) throw new Error(`duplicate gloss for ${row.id} in ${f}`);
      m.set(row.id, { en: (row.en || '').trim(), de: (row.de || '').trim(), cefr: (row.cefr || '').trim() || null, register: (row.register || '').trim() || null, display: (row.display || '').trim() || null, file: f });
    }
  }
  return m;
}
