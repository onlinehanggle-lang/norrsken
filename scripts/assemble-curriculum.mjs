#!/usr/bin/env node
// Builds content-src/curriculum.json: the full path of ~242 levels.
//
//   6 pronunciation levels, then grammar (G) and vocab (V) levels:
//   stage 1: (G V) ×30 · stage 2: (G V V) ×18 · stage 3: (G V V V V) ×12 · stage 4: G + ~7 V, ×8
//
// Vocab levels take words in frequency order, 15–20 per level. Words a grammar lesson needs
// are pulled into the vocab levels before it; words a lesson introduces are placed in it.
//
//   node scripts/assemble-curriculum.mjs              plan everything
//   node scripts/assemble-curriculum.mjs --freeze 26  keep levels 1–26 exactly as they are

import { levelId, readJson, readJsonl, readYaml, rel, writeJson } from './lib/common.mjs';

const args = process.argv.slice(2);
const freezeAt = args.includes('--freeze') ? Number(args[args.indexOf('--freeze') + 1]) : 0;

const all = readJsonl(rel('content-src', 'lexicon', 'ranked.jsonl')).sort((a, b) => a.rank - b.rank);
const byId = new Map(all.map((w) => [w.id, w]));
const specs = readYaml(rel('content-src', 'grammar', 'specs.yaml'));
const pron = readYaml(rel('content-src', 'pron', 'specs.yaml'));
const previous = readJson(rel('content-src', 'curriculum.json'), null);

const problems = [];
for (const s of specs) {
  for (const id of [...(s.introduces ?? []), ...(s.needs ?? [])]) {
    if (!byId.has(id)) problems.push(`${s.id}: unknown word id "${id}"`);
  }
}
if (problems.length) {
  console.error(problems.join('\n'));
  console.error('\nFix the ids in content-src/grammar/specs.yaml (see content-src/lexicon/ranked.jsonl).');
  process.exit(1);
}

// ---------------------------------------------------------------- slot pattern
const STAGE_VOCAB = { 1: 1, 2: 2, 3: 4 };
const TOTAL_VOCAB = 168;
const slots = [];
for (const p of pron) slots.push({ kind: 'pron', ref: p.id, stage: 0, title: p.title, subtitle: p.subtitle });
const stage4 = specs.filter((s) => s.stage === 4);
const vocabBefore4 = specs.filter((s) => s.stage < 4).reduce((n, s) => n + STAGE_VOCAB[s.stage], 0);
const left4 = TOTAL_VOCAB - vocabBefore4;
specs.forEach((s) => {
  slots.push({ kind: 'grammar', ref: s.id, stage: s.stage, title: s.title, subtitle: s.subtitle, spec: s });
  let n = STAGE_VOCAB[s.stage];
  if (s.stage === 4) {
    const i = stage4.indexOf(s);
    n = Math.floor(left4 / stage4.length) + (i < left4 % stage4.length ? 1 : 0);
  }
  for (let k = 0; k < n; k++) slots.push({ kind: 'vocab', stage: s.stage });
});

// ---------------------------------------------------------------- assignment
const introduced = new Set(specs.flatMap((s) => s.introduces ?? []));
const placed = new Map(); // id → level number
const levels = [];

if (freezeAt && previous) {
  for (const L of previous.levels.filter((l) => l.n <= freezeAt)) {
    levels.push(L);
    for (const id of L.words) placed.set(id, L.n);
  }
}

let queue = all.filter((w) => !w.reserve && !introduced.has(w.id) && !placed.has(w.id)).map((w) => w.id);
const lemmaOf = (id) => byId.get(id)?.lemma;
const warnings = [];

function nextGrammar(fromIndex) {
  for (let i = fromIndex; i < slots.length; i++) if (slots[i].kind === 'grammar') return { slot: slots[i], index: i };
  return null;
}

function vocabSlotsBetween(from, to) {
  let n = 0;
  for (let i = from; i < to; i++) if (slots[i].kind === 'vocab') n++;
  return n;
}

slots.forEach((slot, i) => {
  const n = i + 1;
  if (n <= levels.length) return; // frozen
  const L = { id: levelId(n), n, kind: slot.kind, stage: slot.stage, title: slot.title, words: [] };
  if (slot.ref) L.ref = slot.ref;
  if (slot.subtitle) L.subtitle = slot.subtitle;

  if (slot.kind === 'grammar') {
    for (const id of slot.spec.introduces ?? []) {
      if (placed.has(id)) continue;
      L.words.push(id);
      placed.set(id, n);
    }
    queue = queue.filter((id) => !placed.has(id));
  } else if (slot.kind === 'vocab') {
    const remainingSlots = slots.slice(i).filter((s) => s.kind === 'vocab').length;
    const target = Math.max(15, Math.min(20, Math.round(queue.length / remainingSlots)));
    // Pull what the next grammar lesson needs, spread over the vocab levels before it.
    const g = nextGrammar(i + 1);
    if (g) {
      const missing = (g.slot.spec.needs ?? []).filter((id) => !placed.has(id) && !(g.slot.spec.introduces ?? []).includes(id));
      const before = vocabSlotsBetween(i, g.index);
      const share = Math.max(Math.ceil(missing.length / Math.max(1, before)), Math.min(5, missing.length));
      for (const id of missing.slice(0, share)) {
        L.words.push(id);
        placed.set(id, n);
        const w = byId.get(id);
        if (w && w.rank - (queue.length ? byId.get(queue[0]).rank : w.rank) > 800) {
          warnings.push(`${L.id}: "${id}" (#${w.rank}) pulled far ahead of its frequency for ${g.slot.ref}`);
        }
      }
      queue = queue.filter((id) => !placed.has(id));
    }
    // Fill in rank order; keep same-spelling words (lag~team / lag~law) at least 3 levels apart.
    const recentLemmas = new Set(levels.slice(-3).flatMap((l) => l.words.map(lemmaOf)));
    const deferred = [];
    while (L.words.length < target && queue.length) {
      const id = queue.shift();
      const lemma = lemmaOf(id);
      if (recentLemmas.has(lemma) || L.words.some((x) => lemmaOf(x) === lemma)) {
        deferred.push(id);
        if (deferred.length > 40) break;
        continue;
      }
      L.words.push(id);
      placed.set(id, n);
    }
    queue = [...deferred, ...queue];
    const ranks = L.words.map((id) => byId.get(id).rank);
    const heads = L.words
      .slice()
      .sort((a, b) => byId.get(a).rank - byId.get(b).rank)
      .slice(0, 3)
      .map((id) => byId.get(id).lemma);
    L.title = heads.join(' · ');
    L.subtitle = `${L.words.length} words · most common #${Math.min(...ranks)}–${Math.max(...ranks)}`;
  }
  levels.push(L);
});

if (queue.length) warnings.push(`${queue.length} words were left over: ${queue.slice(0, 10).join(', ')}…`);
for (const s of specs) {
  for (const id of s.needs ?? []) {
    const at = placed.get(id);
    const gl = levels.find((l) => l.ref === s.id)?.n;
    if (at === undefined || (gl !== undefined && at >= gl)) warnings.push(`${s.id} needs "${id}" but it comes at level ${at ?? '–'}`);
  }
}

const curriculum = {
  stages: [
    { n: 0, title: 'Sounds of Swedish', cefr: 'Pronunciation' },
    { n: 1, title: 'Foundations', cefr: 'A1' },
    { n: 2, title: 'Building', cefr: 'A2' },
    { n: 3, title: 'Expanding', cefr: 'B1' },
    { n: 4, title: 'Mastery', cefr: 'B2 · C1' },
  ],
  levels,
};
writeJson(rel('content-src', 'curriculum.json'), curriculum, true);

const vocab = levels.filter((l) => l.kind === 'vocab');
console.log(`${levels.length} levels: ${levels.filter((l) => l.kind === 'pron').length} pronunciation, ${levels.filter((l) => l.kind === 'grammar').length} grammar, ${vocab.length} vocab`);
console.log(`${placed.size} words placed · vocab level sizes ${Math.min(...vocab.map((l) => l.words.length))}–${Math.max(...vocab.map((l) => l.words.length))}`);
for (const w of warnings) console.warn(`  warn  ${w}`);
