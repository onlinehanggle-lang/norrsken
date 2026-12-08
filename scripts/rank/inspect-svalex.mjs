// Dump SVALex rows sorted by total frequency (exploration helper).
// usage: node scripts/rank/inspect-svalex.mjs [from] [to] [TAG <tag>|WORD <regex>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const txt = fs.readFileSync(path.join(root, 'data/raw/svalex/extracted/svalex.tsv'), 'utf8');
const lines = txt.split(/\r?\n/).filter((l) => l.length);
const header = lines[0].split('\t');
const ix = (n) => header.indexOf(n);
const rows = lines.slice(1).map((l) => {
  const c = l.split('\t');
  return {
    w: c[0],
    tag: c[1],
    f: ['a1', 'a2', 'b1', 'b2', 'c1'].map((lv) => Number(c[ix('level_freq@' + lv)])),
    tot: Number(c[ix('total_freq@total')]),
    nb: ['a1', 'a2', 'b1', 'b2', 'c1'].map((lv) => Number(c[ix('nb_doc@' + lv)])),
    nbt: Number(c[ix('nb_doc@total')]),
  };
});
rows.sort((a, b) => b.tot - a.tot);
const from = Number(process.argv[2] || 0);
const to = Number(process.argv[3] || 100);
let out = rows.map((r, i) => ({ ...r, rank: i + 1 }));
if (process.argv[4] === 'TAG') out = out.filter((r) => r.tag === process.argv[5]);
else if (process.argv[4] === 'WORD') { const re = new RegExp(process.argv[5]); out = out.filter((r) => re.test(r.w)); }
out = out.slice(from, to);
for (const r of out) console.log([r.rank, r.w, r.tag, r.tot, r.f.join('/'), r.nb.join('/'), r.nbt].join('\t'));
