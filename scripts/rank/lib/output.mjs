// Output writers: candidates.jsonl, ranked.jsonl, ranking-report.md, diagnostics.
import { writeText, writeJsonl, round, readText, P } from './util.mjs';
import fs from 'node:fs';

const r2 = (x) => round(x, 2);
const LEVEL_UP = { a1: 'A1', a2: 'A2', b1: 'B1', b2: 'B2', c1: 'C1' };
const REVIEW_ONLY_FLAGS = new Set(['svalex_A1_but_rank_gt_2500', 'absent_svalex_rank_lt_1000']);

export function outPos(it) {
  if (it.mwe && it.pos !== 'verb') return 'phrase';
  return it.pos;
}

export function display(it) {
  const g = it.gloss;
  if (g && g.display) return g.display;
  if (it.pos === 'noun' && !it.mwe && !it.proper && !it.pluraliaTantum && it.gender) return `${it.gender} ${it.lemma}`;
  return it.lemma;
}

// CEFR: an explicit curator value in the gloss file wins (used where SVALex has no level, and for a
// few split items whose SVALex level is implausible); else SVALex's first level with >= 2 books;
// else a rough estimate from the rank.
function estimateCefr(it) {
  if (it.gloss && it.gloss.cefr) return it.gloss.cefr;
  if (it.svalexLevel) return LEVEL_UP[it.svalexLevel];
  const r = it.rank || 9999;
  return r <= 500 ? 'A1' : r <= 1200 ? 'A2' : r <= 2200 ? 'B1' : 'B2';
}

function candidateRow(it) {
  return {
    id: it.id,
    key: it.key,
    lemma: it.lemma,
    pos: it.pos,
    gender: it.gender,
    rank: it.rank || null,
    score: r2(it.score),
    baseScore: r2(it.baseScore),
    freq: { subs: r2(it.aligned.subs), kelly: r2(it.aligned.kelly), svalex: r2(it.aligned.svalex) },
    raw: {
      subsCount: it.raw.subsCount,
      subsPm: r2(it.raw.subsPm),
      kellyWpm: r2(it.raw.kellyWpm),
      svalexPm: r2(it.raw.svalexPm),
      svalexBooks: it.nBooks,
      svalexLevel: it.svalexLevel,
    },
    flags: [...it.flags].sort(),
    excluded: it.excluded || null,
    records: [...it.origKeys].sort(),
    split: it.splitInfo && it.splitInfo.length ? it.splitInfo : undefined,
    rerank: it.rerank ? { delta: it.rerank.delta, score: it.rerank.score, maxRank: it.rerank.maxRank, liftedFrom: it.liftedFrom, reason: it.rerank.reason } : undefined,
    register: it.register,
  };
}

function rankedRow(it, PARAMS) {
  const g = it.gloss || {};
  const flags = [...it.flags].filter((f) => !REVIEW_ONLY_FLAGS.has(f)).sort();
  return {
    id: it.id,
    rank: it.rank,
    lemma: it.lemma,
    display: display(it),
    pos: outPos(it),
    gender: it.pos === 'noun' && !it.pluraliaTantum ? it.gender || null : null,
    en: g.en || '',
    de: g.de || '',
    cefr: estimateCefr(it),
    register: it.register || 'neutral',
    reserve: it.rank > PARAMS.listSize,
    freq: { subs: r2(it.aligned.subs), kelly: r2(it.aligned.kelly), svalex: r2(it.aligned.svalex), score: r2(it.score) },
    flags,
  };
}

export function writeOutputs(ctx) {
  const { items, ranked, DIAG, say, PARAMS } = ctx;
  const rows = [...items].sort((a, b) => (a.rank || 1e9) - (b.rank || 1e9) || b.score - a.score);
  writeJsonl('data/derived/candidates.jsonl', rows.map(candidateRow));
  say(`wrote data/derived/candidates.jsonl (${rows.length} rows)`);

  const total = PARAMS.listSize + PARAMS.reserve;
  const out = ranked.slice(0, total);
  const missing = out.filter((it) => !it.gloss || !it.gloss.en || !it.gloss.de);
  const outRows = out.map((it) => rankedRow(it, PARAMS));
  validateRanked(outRows, total);
  writeJsonl('content-src/lexicon/ranked.jsonl', outRows);
  say(`wrote content-src/lexicon/ranked.jsonl (${outRows.length} rows; ${missing.length} without gloss)`);
  if (missing.length) console.warn(`WARN ${missing.length} ranked items lack glosses, e.g. ${missing.slice(0, 15).map((it) => it.id).join(' ')}`);
  writeReport(ctx, out);
  say('wrote data/derived/ranking-report.md');
  writeGlossTodo(ctx);
  if (DIAG) writeDiag(ctx);
}

function validateRanked(rows, total) {
  const ids = new Set();
  const POS = new Set(['noun', 'verb', 'adj', 'adv', 'pron', 'det', 'prep', 'conj', 'subj', 'num', 'interj', 'particle', 'phrase']);
  if (rows.length !== total) throw new Error(`ranked.jsonl must have ${total} rows, got ${rows.length}`);
  rows.forEach((r, i) => {
    if (r.rank !== i + 1) throw new Error(`rank gap at ${r.id}`);
    if (ids.has(r.id)) throw new Error(`duplicate id ${r.id}`);
    ids.add(r.id);
    if (!/^[a-z0-9_\-]+(~[a-z0-9_\-]+)?$/.test(r.id)) throw new Error(`bad id ${r.id}`);
    if (!POS.has(r.pos)) throw new Error(`bad pos ${r.pos} for ${r.id}`);
    if (r.en && r.en.split('; ').length > 4) throw new Error(`more than 4 senses in en gloss of ${r.id}`);
  });
}

// ------------------------------------------------------------------ gloss work list
function hint(it) {
  const h = [];
  if (it.sense) h.push(`sense:${it.sense}`);
  if (it.id.includes('~') && !it.sense) h.push(`homograph:${it.id.split('~')[1]}`);
  const other = [...it.origKeys].filter((k) => k !== it.key);
  if (other.length) h.push(`merged:${other.join(',')}`);
  if (it.forms) {
    const tbl = [...it.forms].filter(([, v]) => v.tag === 'table' || v.tag === 'variant').map(([f]) => f);
    if (tbl.length) h.push(`forms:${tbl.slice(0, 8).join(',')}`);
  }
  if (it.pluraliaTantum) h.push('plural-only');
  if (it.mwe) h.push('multiword');
  for (const r of it.records) {
    if (r.src !== 'kelly') continue;
    if (/stötande/.test(r.example || '') || /stötande/.test(r.formInfo || '')) h.push('kelly:offensive');
    if (/vardagl/.test(r.example || '') || /vardagl/.test(r.formInfo || '')) h.push('kelly:colloquial');
  }
  return [...new Set(h)].join(' ');
}

function writeGlossTodo(ctx) {
  const { ranked, PARAMS } = ctx;
  const n = PARAMS.listSize + PARAMS.reserve + 150;
  const lines = ['rank\tid\tlemma\tpos\tgender\tdisplay\tsvalex_level\thas_gloss\thint'];
  for (const it of ranked.slice(0, n)) {
    lines.push([it.rank, it.id, it.lemma, outPos(it), it.gender || '', display(it), it.svalexLevel ? LEVEL_UP[it.svalexLevel] : '', it.gloss ? 'y' : '', hint(it)].join('\t'));
  }
  writeText('data/derived/gloss_todo.tsv', lines.join('\n') + '\n');
}

// ------------------------------------------------------------------ report
function md(s) {
  return String(s).replace(/\|/g, '\\|');
}

function writeReport(ctx, out) {
  const { PARAMS, items, ranked, pool, med, shift, shared, subs, subsRaw, att, overrides, variantsCfg, formSplits, mweCfg, autoMergeLog, cleanLog, lex } = ctx;
  const L = [];
  const now = 'generated by scripts/rank/build.mjs';
  L.push('# Ranked Swedish vocabulary: build report', '', `_${now}; do not edit by hand._`, '');
  L.push('## Method summary', '');
  L.push(`- **Sources.** Kelly (SweWaC web corpus, ${ctx.kRecs.length} cleaned records), SVALex (coursebook frequencies, ${ctx.sRecs.length} cleaned records from ${ctx.svalex.nBooksTotal} books) and OpenSubtitles 2018 (${subsRaw.counts.size} forms, ${subsRaw.total.toLocaleString('en')} tokens).`);
  L.push('- **Cleaning.** Records keyed by (lemma, coarse POS). Dropped: Kelly placeholder frequencies (IDs 1–86, wpm 1,000,000 treated as missing), broken rows (`Bproper name`, `kl.`), tokens with digits or dots, stray single letters, abbreviations, proper nouns (except Sverige), SVALex `x-tal`/empty rows and coursebook leaks. Renamed: old headwords (skola→ska, finna→finnas, böra→bör, mången→många, mycken→mycket, minna→minnas, sån→sådan), `varkeneller`→varken, `antingeneller`→antingen. Kelly frequencies treated as missing for the known lemmatizer errors (dess, å, analog, unna, äga, te sig, riva, el, ro, öva, ämna and a few more) and web-biased lemmas (kommentar, inlägg, blogg, länk, kommission). Subtitles: â/ã→å repaired when the result is a known form, leading l→I OCR errors repaired (lnte→inte), tokens with digits/dots dropped.');
  L.push(`- **Candidate pool.** Lemmas in Kelly's or SVALex's top ${PARAMS.poolTopN} by frequency, plus curated spoken/everyday additions, ordinals, idiomatic multiword items and split targets: **${pool.size} items**.`);
  L.push('- **Subtitle frequency per lemma.** A form→lemma index is generated by rule (noun, verb and adjective paradigms; paradigm alternatives such as plural -ar/-er or verb class 1/2 are chosen by subtitle evidence that ignores forms another lemma could also produce), plus a hand-written irregular table (`curation/irregular.json`) and colloquial variants (`curation/variants.json`). Each form carries a confidence tier (1 lemma, 2 inflection, 3 low-confidence guess/genitive/passive/participle); tier-3 claims are dropped when a tier-1/2 claim exists, and items outside the pool never outrank pool items. Ambiguous forms: ' + Object.keys(formSplits).length + ' hand splits in `curation/form_splits.json` (e.g. var → vara 0.80 / var~where 0.18 / var~each 0.02); all others are split in proportion to the lemmas\' combined Kelly + SVALex frequency.');
  L.push(`- **Score.** Each source → log10 per million; sources shifted to a common median over the ${shared.length} lemmas they share (medians: subtitles ${r2(med.subs)}, Kelly ${r2(med.kelly)}, SVALex ${r2(med.svalex)}; shifts ${r2(shift.subs)} / ${r2(shift.kelly)} / ${r2(shift.svalex)}). By-design gaps (SVALex has no object/possessive pronouns; subtitles have no multiword items) stay missing. Each value is clipped to ±${PARAMS.clip} of the lemma's median across sources, then averaged with weights subtitles ${PARAMS.weights.subs}, Kelly ${PARAMS.weights.kelly}, SVALex ${PARAMS.weights.svalex} (SVALex weight × books/5 below 5 books). Single-source lemmas get −${PARAMS.singleSourcePenalty} and a flag. Ties within ${PARAMS.tieWindow}: earlier SVALex level (first level with ≥2 books), then more books.`);
  L.push('- **Lexical decisions.** Rule-based merges of same-word POS splits (pronoun/determiner, adjective/adverb, particle/adverb, preposition/adverb, conjunction/subjunction) and folding of -t adverbs into their adjective unless the meaning shifted; curated merges, splits, includes, excludes and reranks in `curation/overrides.jsonl`; homograph ids in `curation/senses.json`; idiomatic multiword whitelist in `curation/mwe_whitelist.json`.');
  L.push('- **Curation.** All flagged rows in the top 3400 reviewed; the whole top 3400 scanned for junk. Core sets taught together (numbers, days, months, family, basic foods, colors, body parts, time words) are lifted into the top 1000 and a list of ordinary everyday words into the top 3000 with `maxRank` reranks (checked by `scripts/rank/check-sanity.mjs`). Glosses, CEFR estimates and register in `curation/glosses*.tsv`.');
  L.push('');
  // counts per POS
  const main = out.filter((it) => it.rank <= PARAMS.listSize);
  const reserve = out.filter((it) => it.rank > PARAMS.listSize);
  const cnt = (arr) => arr.reduce((m, it) => { const p = outPos(it); m[p] = (m[p] || 0) + 1; return m; }, {});
  const c1 = cnt(main);
  const c2 = cnt(reserve);
  const posOrder = ['noun', 'verb', 'adj', 'adv', 'pron', 'det', 'prep', 'conj', 'subj', 'num', 'interj', 'particle', 'phrase'];
  L.push('## Counts per POS', '', '| POS | ranks 1–3000 | reserve 3001–3200 |', '|---|---:|---:|');
  for (const p of posOrder) L.push(`| ${p} | ${c1[p] || 0} | ${c2[p] || 0} |`);
  L.push(`| **total** | ${main.length} | ${reserve.length} |`, '');
  const reg = main.reduce((m, it) => { m[it.register] = (m[it.register] || 0) + 1; return m; }, {});
  L.push(`Register (1–3000): ${Object.entries(reg).map(([k, v]) => `${k} ${v}`).join(', ')}. Plural-only nouns: ${main.filter((it) => it.pluraliaTantum).map((it) => it.lemma).join(', ')}. Multiword items in 1–3200: ${out.filter((it) => it.mwe).length}.`, '');
  // top 150
  L.push('## Top 150', '', '| # | display | pos | en | de | cefr |', '|---:|---|---|---|---|---|');
  for (const it of out.slice(0, 150)) L.push(`| ${it.rank} | ${md(display(it))} | ${outPos(it)} | ${md((it.gloss && it.gloss.en) || '')} | ${md((it.gloss && it.gloss.de) || '')} | ${estimateCefr(it)} |`);
  L.push('');
  // decisions
  const byAction = (a) => overrides.filter((o) => o.action === a);
  L.push('## Curation decisions', '');
  L.push(`Totals: ${['exclude', 'include', 'merge', 'split', 'setPos', 'setGender', 'rerank'].map((a) => `${a} ${byAction(a).length}`).join(', ')} (curated, \`curation/overrides.jsonl\`); ${autoMergeLog.length} rule-based merges; ${Object.keys(formSplits).length} hand form splits; ${variantsCfg.variants.length} colloquial variants; ${Object.keys(mweCfg.keep).length} whitelisted multiword items.`, '');
  L.push('### Exclusions', '');
  const ex = items.filter((it) => it.excluded);
  const exGroups = new Map();
  for (const it of ex) {
    const k = /multiword/.test(it.excluded) ? 'Non-idiomatic multiword items (not whitelisted)' : it.excluded;
    if (!exGroups.has(k)) exGroups.set(k, []);
    exGroups.get(k).push(it);
  }
  for (const [k, arr] of [...exGroups].sort((a, b) => b[1].length - a[1].length)) {
    arr.sort((a, b) => b.score - a.score);
    const shown = arr.length > 60 ? arr.slice(0, 60) : arr;
    L.push(`- **${md(k)}** (${arr.length}): ${shown.map((it) => it.lemma).join(', ')}${arr.length > 60 ? ', …' : ''}`);
  }
  const dropLog = cleanLog.filter((l) => l[1] === 'drop' && l[0] !== 'subs');
  const dropReasons = new Map();
  for (const l of dropLog) { const k = `${l[0]}: ${l[4]}`; if (!dropReasons.has(k)) dropReasons.set(k, []); dropReasons.get(k).push(l[2]); }
  L.push('', 'Dropped during source cleaning:', '');
  for (const [k, arr] of dropReasons) L.push(`- ${md(k)} (${arr.length}): ${arr.slice(0, 40).map(md).join(', ')}${arr.length > 40 ? ', …' : ''}`);
  const nf = cleanLog.filter((l) => l[1] === 'nullFreq');
  L.push('', `Kelly frequency treated as missing (${nf.length}): ${nf.map((l) => `${l[2]} (${l[4]})`).join('; ')}`, '');
  L.push('### Merges', '');
  L.push('Curated merges (`overrides.jsonl`):', '');
  for (const o of byAction('merge')) L.push(`- ${md(o.id)} → ${md(o.into)}: ${md(o.reason || '')}`);
  for (const o of byAction('setPos')) L.push(`- ${md(o.id)} → pos ${o.pos}: ${md(o.reason || '')}`);
  L.push('', 'Rule-based merges:', '');
  const ruleGroups = new Map();
  for (const m of autoMergeLog) { if (!ruleGroups.has(m.rule)) ruleGroups.set(m.rule, []); ruleGroups.get(m.rule).push(`${m.from}→${m.into.split('|').slice(0, 2).join('|')}`); }
  for (const [r, arr] of ruleGroups) L.push(`- **${r}** (${arr.length}): ${arr.map(md).join(', ')}`);
  L.push('', 'Colloquial variants merged into standard lemmas (`variants.json`): ' + variantsCfg.variants.map((v) => `${v.form}→${[].concat(v.to).map((t) => t.split('|')[0]).join('/')}`).join(', '), '');
  L.push('### Splits and homographs', '');
  for (const o of byAction('split')) L.push(`- ${md(o.id)} (${o.source || 'kelly+svalex'}) → ${o.into.map(md).join(', ')}${o.drop ? `; missing by design for ${o.drop.map(md).join(', ')}` : ''}: ${md(o.reason || '')}`);
  const homo = out.filter((it) => it.id.includes('~'));
  L.push('', `Homograph ids in the list (${homo.length}): ${homo.map((it) => `${it.id} (${(it.gloss && it.gloss.en ? it.gloss.en.split(';')[0] : it.pos)})`).join(', ')}`, '');
  L.push(`Hand form splits (${Object.keys(formSplits).length}): ${Object.entries(formSplits).map(([f, s]) => `${f} → ${Object.entries(s).map(([t, w]) => `${t} ${w}`).join(' / ')}`).join('; ')}`, '');
  L.push('### Includes, gender fixes and reranks', '');
  L.push(`- **Includes** (${byAction('include').length}): ${byAction('include').map((o) => `${o.id.split('|')[0]} (${md(o.reason || '')})`).join('; ')}`);
  L.push(`- **Gender / plural-only** (${byAction('setGender').length}): ${byAction('setGender').map((o) => `${o.id.split('|')[0]} → ${o.gender || 'plural-only'}`).join(', ')}`);
  const lifted = out.filter((it) => it.liftedTo);
  L.push(`- **Lifted into core ranges** (${lifted.length}): ${lifted.map((it) => `${it.lemma} ${it.liftedFrom}→${it.rank}`).join(', ')}`);
  L.push(`- **Score adjustments**: ${byAction('rerank').filter((o) => typeof o.delta === 'number').map((o) => `${o.id.split('|')[0]} ${o.delta} (${md(o.reason)})`).join('; ')}`, '');
  L.push(`- **Multiword items kept** (${Object.keys(mweCfg.keep).length}): ${Object.keys(mweCfg.keep).map((k) => k.split('|')[0]).join(', ')}`, '');
  // doubts
  L.push('## Doubts', '');
  if (fs.existsSync(P('curation/report_doubts.json'))) {
    for (const d of JSON.parse(readText('curation/report_doubts.json')).doubts) L.push(`- ${d}`);
  }
  L.push('');
  writeText('data/derived/ranking-report.md', L.join('\n'));
}

// ------------------------------------------------------------------ diagnostics
function tsv(rows) {
  return rows.map((r) => r.map((c) => (c === null || c === undefined ? '' : String(c))).join('\t')).join('\n') + '\n';
}

function writeDiag(ctx) {
  const { lex, items, ranked, att, cleanLog, subs, say } = ctx;
  const um = [...att.unmapped].sort((a, b) => b[1] - a[1]).slice(0, 6000);
  writeText('data/derived/diag/unmapped.tsv', tsv([['form', 'count'], ...um]));
  const amb = [...att.ambiguous].sort((a, b) => b.n - a.n).slice(0, 1500);
  writeText('data/derived/diag/ambiguous.tsv', tsv([['form', 'count', 'candidates'], ...amb.map((a) => [a.form, a.n, a.cands.map((c) => `${c.key}:${c.tier}:${c.share.toFixed(2)}`).join('  ')])]));
  const aa = [...att.allAmbiguous].sort((a, b) => b.n - a.n).slice(0, 600);
  writeText('data/derived/diag/ambiguous_all.tsv', tsv([['form', 'count', 'resolution', 'candidates'], ...aa.map((a) => [a.form, a.n, a.how, a.cands.join('  ')])]));
  const byLemma = new Map();
  for (const it of items) {
    if (!byLemma.has(it.lemma)) byLemma.set(it.lemma, []);
    byLemma.get(it.lemma).push(it);
  }
  const multi = [...byLemma.values()].filter((g) => g.length > 1).sort((a, b) => Math.max(...b.map((x) => x.score)) - Math.max(...a.map((x) => x.score)));
  writeText('data/derived/diag/multipos.tsv', tsv([['lemma', 'items'], ...multi.map((g) => [g[0].lemma, g.map((it) => `${it.key}=${it.id} r${it.rank || '-'} s${it.score.toFixed(2)} K${fmt(it.raw.kellyWpm)} S${fmt(it.raw.svalexPm)} T${it.raw.subsCount}${it.excluded ? ' EXCL' : ''}`).join('  |  ')])]));
  writeText('data/derived/diag/clean_log.tsv', tsv([['source', 'action', 'a', 'b', 'note'], ...cleanLog]));
  const top = ranked.slice(0, 4000).map((it) => [
    it.rank, it.id, it.key, it.gender || '', it.score.toFixed(2),
    fmtv(it.aligned.subs), fmtv(it.aligned.kelly), fmtv(it.aligned.svalex), it.nBooks, it.svalexLevel || '',
    [...it.flags].join(','),
    it.forms ? [...it.forms.keys()].slice(0, 14).join(' ') : '',
  ]);
  writeText('data/derived/diag/ranked.tsv', tsv([['rank', 'id', 'key', 'g', 'score', 'subs', 'kelly', 'svalex', 'books', 'lvl', 'flags', 'forms'], ...top]));
  const ex = items.filter((it) => it.excluded).sort((a, b) => b.score - a.score).map((it) => [it.key, it.id, it.score.toFixed(2), it.excluded]);
  writeText('data/derived/diag/excluded.tsv', tsv([['key', 'id', 'score', 'reason'], ...ex]));
  const gc = items.filter((it) => it.genderConflict).sort((a, b) => b.score - a.score).map((it) => [it.key, it.rank || '', it.gender, Math.round(it.genderConflict.en), Math.round(it.genderConflict.ett)]);
  writeText('data/derived/diag/gender_conflicts.tsv', tsv([['key', 'rank', 'chosen', 'en-weight', 'ett-weight'], ...gc]));
  writeText('data/derived/diag/auto_merges.tsv', tsv([['from', 'into', 'rule'], ...(ctx.autoMergeLog || []).map((m) => [m.from, m.into, m.rule])]));
  const outside = [...lex.items.values()].filter((it) => !ctx.pool.has(it.key)).map((it) => [it.key, Math.round(att.counts.get(it.key) || 0), (lex.kellyValue(it) || 0).toFixed(1), (lex.svalexValue(it) || 0).toFixed(1)]).filter((r) => r[1] >= 1500).sort((a, b) => b[1] - a[1]);
  writeText('data/derived/diag/outside_pool.tsv', tsv([['key', 'subsCount', 'kellyWpm', 'svalexPm'], ...outside]));
  const noG = ranked.filter((it) => it.pos === 'noun' && !it.gender && it.rank <= 3500).map((it) => [it.rank, it.key]);
  writeText('data/derived/diag/nouns_without_gender.tsv', tsv([['rank', 'key'], ...noG]));
  say('wrote diagnostics to data/derived/diag/');
}

const fmt = (x) => (x === null || x === undefined ? '-' : x >= 100 ? Math.round(x) : x.toFixed(1));
const fmtv = (x) => (x === null || x === undefined ? '' : x.toFixed(2));
