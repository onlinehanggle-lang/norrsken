// Helper used once during curation: prints maxRank rerank lines for the sanity sets
// (core sets taught together, everyday words) so they can be reviewed and appended to
// curation/overrides.jsonl. Not part of the build.
//   node scripts/rank/gen-reranks.mjs > some-file
import { readText, readJson, slugify } from './lib/util.mjs';

const rows = readText('data/derived/candidates.jsonl').trim().split('\n').map((l) => JSON.parse(l));
const sets = readJson('curation/sanity_sets.json');
const existing = new Set(readText('curation/overrides.jsonl').split('\n').filter((l) => l.includes('"rerank"')).map((l) => JSON.parse(l).id));
const byId = new Map(rows.map((r) => [r.id, r]));
const pick = (w, prefPos) => {
  if (w.includes('~')) { const [l, s] = w.split('~'); return byId.get(`${slugify(l)}~${s}`); }
  const hits = rows.filter((r) => r.lemma === w && !r.excluded);
  if (!hits.length) return null;
  const pref = prefPos && hits.find((r) => r.pos === prefPos);
  return pref || hits.sort((a, b) => (a.rank || 1e9) - (b.rank || 1e9))[0];
};
const out = [];
const emit = (w, maxRank, why, prefPos) => {
  const r = w === 'en' && prefPos === 'num' ? byId.get('en~one') : pick(w, prefPos);
  if (!r) { console.error(`not found: ${w}`); return; }
  if (existing.has(r.id)) return;
  existing.add(r.id);
  out.push(JSON.stringify({ action: 'rerank', id: r.id, maxRank, reason: why }));
};
for (const w of ['tack', 'hej']) emit(w, 100, 'core spoken word expected in the top 100');
for (const [name, s] of Object.entries(sets.coreSets)) {
  for (const w of s.words) emit(w, s.maxRank, `core set '${name}' is taught together and must be in the top ${s.maxRank}`, name === 'numbers' ? 'num' : null);
}
for (const w of sets.everyday) {
  const r = w.includes('~') ? pick(w) : pick(w);
  if (r && r.rank && r.rank <= 3000) continue;
  emit(w, 3000, 'ordinary everyday word that the 3000 must contain');
}
console.log(out.join('\n'));
