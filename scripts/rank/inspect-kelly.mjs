// Dump Kelly entries sorted by wpm (exploration helper).
// usage: node scripts/rank/inspect-kelly.mjs [from] [to] [filter-regex]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const xml = fs.readFileSync(path.join(root, 'data/raw/kelly/kelly.xml'), 'utf8');
const entries = xml.split('<LexicalEntry>').slice(1).map((e) => {
  const f = {};
  for (const m of e.matchAll(/<feat att="([^"]+)" val="([^"]*)"\s*\/>/g)) (f[m[1]] ||= []).push(m[2]);
  return f;
});
const from = Number(process.argv[2] || 0);
const to = Number(process.argv[3] || 100);
const re = process.argv[4] ? new RegExp(process.argv[4]) : null;
const rows = entries.map((f) => ({
  id: Number(f.kellyID[0]),
  w: f.writtenForm[0],
  pos: f.partOfSpeech[0],
  kpos: f.kellyPartOfSpeech[0],
  wpm: Number(f.wpm[0].replace(',', '.')),
  raw: f.rawFreq[0],
  cefr: f.cefr[0],
  src: f.source[0],
  gram: (f.gram || []).join('|'),
  fi: (f.formInformation || []).join('|'),
  ex: (f.example || []).join('|'),
}));
rows.sort((a, b) => a.id - b.id);
let out = rows.slice(from, to);
if (process.argv[4] === 'FIEX') out = rows.filter((r) => r.fi || r.ex);
else if (process.argv[4] === 'NOGENDER') out = rows.filter((r) => r.kpos === 'noun' || r.kpos === 'noun-en/-ett');
else if (process.argv[4] === 'POS') out = rows.filter((r) => r.kpos === process.argv[5]);
else if (process.argv[4] === 'RE') { const r2 = new RegExp(process.argv[5]); out = rows.filter((r) => r2.test(r.w)); }
else if (re) out = rows.filter((r) => re.test(r.w));
for (const r of out) console.log([r.id, r.w, r.pos, r.kpos, r.wpm, r.raw, r.cefr, r.src, r.gram, r.fi, r.ex].join('\t'));
