#!/usr/bin/env node
// What may a lesson at a given level use? Prints every taught word with its usable forms.
//   node scripts/known-words.mjs L011          words + forms usable in level 11 (incl. its own introductions)
//   node scripts/known-words.mjs G03           same, by grammar lesson id
import { readJson, readYaml, rel } from './lib/common.mjs';
import { FORM_TAGS, loadLexicon } from './lib/lexicon.mjs';

const arg = process.argv[2];
if (!arg) {
  console.error('usage: node scripts/known-words.mjs <L011|G03>');
  process.exit(1);
}
const cur = readJson(rel('content-src', 'curriculum.json'));
const specs = new Map((readYaml(rel('content-src', 'grammar', 'specs.yaml')) ?? []).map((s) => [s.id, s]));
const level = cur.levels.find((l) => l.id === arg || l.ref === arg);
if (!level) {
  console.error(`no level ${arg}`);
  process.exit(1);
}
const lex = loadLexicon();
const unlocked = new Set();
for (const L of cur.levels) if (L.n <= level.n && L.kind === 'grammar') for (const t of specs.get(L.ref)?.unlocks ?? []) unlocked.add(t);

const byPos = new Map();
for (const L of cur.levels) {
  if (L.n > level.n) break;
  for (const id of L.words) {
    const w = lex.get(id);
    if (!w) continue;
    const tags = FORM_TAGS[w.pos] ?? {};
    const usable = [];
    const locked = [];
    if (w.pos === 'verb') (unlocked.has('vb.inf') ? usable : locked).push(`${w.lemma} (inf)`);
    else usable.push(w.lemma);
    for (const [k, v] of Object.entries(w.forms ?? {})) {
      const tag = k in tags ? tags[k] : null;
      (!tag || unlocked.has(tag) ? usable : locked).push(`${v} (${k})`);
    }
    const line = `${id.padEnd(14)} ${w.display.padEnd(16)} ${w.en.split(';')[0].padEnd(22)} usable: ${usable.join(', ')}${locked.length ? `   [not yet: ${locked.join(', ')}]` : ''}${L.n === level.n ? '   ← introduced here' : ''}`;
    const list = byPos.get(w.pos) ?? [];
    list.push(line);
    byPos.set(w.pos, list);
  }
}
console.log(`Level ${level.n} (${level.id}${level.ref ? ` · ${level.ref}` : ''}): ${level.title}`);
console.log(`Unlocked forms: ${[...unlocked].sort().join(', ') || '(none)'}\n`);
for (const [pos, lines] of [...byPos.entries()].sort()) {
  console.log(`--- ${pos} (${lines.length})`);
  for (const l of lines) console.log(l);
}
