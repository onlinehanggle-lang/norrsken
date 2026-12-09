#!/usr/bin/env node
// Sanity checks for word details: are the inflected forms real Swedish?
//  - every form of a reasonably common word should be attested in the OpenSubtitles list
//  - regular inflection classes must follow their pattern
//   node scripts/check-forms.mjs [LEVEL …]    (default: all levels that have detail files)
import fs from 'node:fs';
import { readJson, rel } from './lib/common.mjs';
import { loadLexicon } from './lib/lexicon.mjs';

const subsFile = rel('data', 'raw', 'opensubtitles', 'sv_50k.txt');
const attested = new Map();
if (fs.existsSync(subsFile)) {
  for (const line of fs.readFileSync(subsFile, 'utf8').split('\n')) {
    const [w, n] = line.trim().split(' ');
    if (w) attested.set(w, Number(n));
  }
}
const lex = loadLexicon();
const cur = readJson(rel('content-src', 'curriculum.json'));
const want = new Set(process.argv.slice(2));
const levels = cur.levels.filter((l) => (want.size ? want.has(l.id) : true));

const split = (v) =>
  String(v)
    .split(/[,|/]/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

// Checked by hand against a dictionary: correct, just too rare for the 50k subtitle list.
const RARE_BUT_RIGHT = new Set([
  'svenskan', 'svenskor', 'svenskorna', 'kronorna', 'brukat', 'arbetena', 'turerna', 'rätterna',
  'måndagarna', 'tisdagarna', 'onsdagarna', 'torsdagarna', 'fredagarna', 'kvartar', 'kvartarna',
]);
// Adjectives that never take -t or -a.
const INDECLINABLE = new Set(['bra', 'udda', 'extra', 'olika', 'nära', 'enda', 'nästa', 'sista', 'fel']);

let issues = 0;
for (const L of levels) {
  for (const id of L.words) {
    const w = lex.get(id);
    if (!w) continue;
    const problems = [];
    // Comparatives and superlatives are often rare in subtitles even when correct – don't flag them.
    const SKIP_ATTEST = new Set(['comp', 'sup', 'supDef', 'presPart', 'pastPart']);
    for (const [key, value] of Object.entries(w.forms ?? {})) {
      if (SKIP_ATTEST.has(key) && w.pos !== 'verb') continue;
      if (key === 'presPart' || key === 'pastPart') continue;
      for (const f of split(value)) {
        if (f.includes(' ')) continue;
        if (attested.size && w.rank < 2500 && !attested.has(f) && !RARE_BUT_RIGHT.has(f)) problems.push(`${key} "${f}" not attested in subtitles`);
      }
    }
    const f = w.forms ?? {};
    const lemma = w.lemma.toLowerCase();
    if (w.pos === 'verb' && w.cls === 'v1') {
      // -s verbs (hoppas – hoppades – hoppats) keep the -s in every form.
      const s = /as$/.test(lemma) ? 's' : '';
      const base = s ? lemma.slice(0, -1) : lemma;
      const stem = base.replace(/a$/, '');
      const pres = s ? lemma : `${lemma}r`;
      if (f.pres && f.pres !== pres) problems.push(`v1 present should be ${pres}, got ${f.pres}`);
      if (f.pret && f.pret !== `${stem}ade${s}`) problems.push(`v1 past should be ${stem}ade${s}, got ${f.pret}`);
      if (f.sup && f.sup !== `${stem}at${s}`) problems.push(`v1 supine should be ${stem}at${s}, got ${f.sup}`);
    }
    if (w.pos === 'noun' && w.gender === 'ett' && f.sgDef && !/t$/.test(split(f.sgDef)[0])) problems.push(`ett-noun definite "${f.sgDef}" should end in -t`);
    if (w.pos === 'noun' && w.gender === 'en' && f.sgDef && !/n$/.test(split(f.sgDef)[0])) problems.push(`en-noun definite "${f.sgDef}" should end in -n`);
    if (w.pos === 'adj' && f.neu && !/t$/.test(split(f.neu)[0]) && !INDECLINABLE.has(lemma)) problems.push(`adjective neuter "${f.neu}" usually ends in -t`);
    if (!w.ipa) problems.push('no IPA');
    if (!w.mnemonic?.text) problems.push('no mnemonic');
    if (problems.length) {
      issues += problems.length;
      console.log(`${L.id} ${id}: ${problems.join('; ')}`);
    }
  }
}
console.log(`\n${issues} possible issues${attested.size ? '' : ' (subtitle list missing – attestation skipped)'}.`);
