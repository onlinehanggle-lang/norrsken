// Sanity checks on data/derived/candidates.jsonl (run after build.mjs).
//   node scripts/rank/check-sanity.mjs            -> report
// Checks: expected top-100 words, core sets inside their target rank, everyday words inside 3000.
import { readText, readJson, slugify } from './lib/util.mjs';

const rows = readText('data/derived/candidates.jsonl').trim().split('\n').map((l) => JSON.parse(l));
const sets = readJson('curation/sanity_sets.json');
const byLemma = new Map();
for (const r of rows) {
  if (!byLemma.has(r.lemma)) byLemma.set(r.lemma, []);
  byLemma.get(r.lemma).push(r);
}
const byId = new Map(rows.map((r) => [r.id, r]));
const best = (lemma) => {
  if (lemma.includes('~')) {
    const [l, s] = lemma.split('~');
    const r = byId.get(`${slugify(l)}~${s}`);
    return r && r.rank ? r : null;
  }
  const hits = (byLemma.get(lemma) || []).filter((r) => r.rank);
  if (!hits.length) return null;
  return hits.sort((a, b) => a.rank - b.rank)[0];
};
const fmt = (w, r) => (r ? `${w}:${r.rank}` : `${w}:MISSING`);
let problems = 0;

console.log('== expected in top 100 ==');
const bad100 = sets.top100.map((w) => [w, best(w)]).filter(([, r]) => !r || r.rank > 100);
console.log(bad100.length ? bad100.map(([w, r]) => fmt(w, r)).join('  ') : 'all ok');
problems += bad100.length;

for (const [name, s] of Object.entries(sets.coreSets)) {
  const bad = s.words.map((w) => [w, best(w)]).filter(([, r]) => !r || r.rank > s.maxRank);
  console.log(`== ${name} (<= ${s.maxRank}) ==`);
  console.log(bad.length ? bad.map(([w, r]) => fmt(w, r)).join('  ') : 'all ok');
  problems += bad.length;
}

console.log('== everyday words expected within 3000 ==');
const badE = sets.everyday.map((w) => [w, best(w)]).filter(([, r]) => !r || r.rank > 3000);
console.log(badE.length ? badE.map(([w, r]) => fmt(w, r)).join('  ') : 'all ok');
problems += badE.length;
console.log(`\n${problems} problems`);
