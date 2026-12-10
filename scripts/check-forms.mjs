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
  'mints', 'hjärtana', 'ledset', 'samhällena', 'situationerna', 'tv:n', 'tv:ar', 'tv:arna', 'tv-apparaterna',
  'middagarna', 'exemplen', 'meningarna', 'munnarna', 'sanningarna', 'språken', 'solarna', 'sorterna',
  'åldrarna', 'intressena', 'lägena', 'käftarna', 'ursäktat', 'metern', 'metrarna', 'meterna', 'riksdagar', 'riksdagarna',
  'aningarna', 'bröden', 'eftermiddagar', 'erfarenheterna', 'faktumen', 'farbröderna', 'farfadern', 'farfäder', 'farfäderna', 'farmodern',
  'farmödrar', 'farmödrarna', 'fastern', 'fastrarna', 'frukostar', 'frukostarna', 'förmiddagar', 'förmiddagarna', 'glassar', 'glassarna',
  'grönsaken', 'halsarna', 'himlarna', 'höstar', 'höstarna', 'innehållit', 'juicer', 'juicerna', 'jularna', 'kommuner',
  'kommunerna', 'kulturerna', 'luncherna', 'magarna', 'morbrodern', 'morbröderna', 'morfadern', 'morfäder', 'morfäderna', 'mormödrarna',
  'mostrarna', 'nackarna', 'näsorna', 'ostarna', 'potatisarna', 'presidenterna', 'ryggarna', 'salladerna', 'släkter', 'släkterna',
  'soppor', 'sopporna', 'spridde', 'stöden', 'syskonet', 'tårtorna', 'utvecklingar', 'utvecklingarna', 'vinerna', 'vårar',
  'vårarna',
  'aktat', 'bestått', 'betydelser', 'betydelserna', 'drottningarna', 'ekonomier', 'ekonomierna', 'fröknar', 'fröknarna', 'födelsedagarna',
  'hälfter', 'hälfterna', 'konsterna', 'kunskaperna', 'köken', 'liknat', 'lösningarna', 'miljöerna', 'mängderna', 'professorerna',
  'radior', 'radiorna', 'semestrarna', 'sällskapen', 'universiteten', 'ursäkterna', 'utbildningar', 'utbildningarna', 'verksamheterna', 'äktenskapen',
  'ödena',
]);
// Adjectives that never take -t or -a.
const INDECLINABLE = new Set(['bra', 'udda', 'extra', 'olika', 'nära', 'enda', 'nästa', 'sista', 'fel', 'förra', 'kul', 'vidare',
  'annorlunda', 'spännande', 'rosa', 'lila', 'orange', 'levande', 'liknande']);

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
      // Multi-word verbs (visa sig) inflect their first word; -s verbs (hoppas – hoppades – hoppats)
      // keep the -s in every form.
      const [head, ...restWords] = lemma.split(' ');
      const rest = restWords.length ? ` ${restWords.join(' ')}` : '';
      const s = /as$/.test(head) ? 's' : '';
      const base = s ? head.slice(0, -1) : head;
      const stem = base.replace(/a$/, '');
      const pres = `${s ? head : `${head}r`}${rest}`;
      const pret = `${stem}ade${s}${rest}`;
      const sup = `${stem}at${s}${rest}`;
      if (f.pres && f.pres !== pres) problems.push(`v1 present should be ${pres}, got ${f.pres}`);
      if (f.pret && f.pret !== pret) problems.push(`v1 past should be ${pret}, got ${f.pret}`);
      if (f.sup && f.sup !== sup) problems.push(`v1 supine should be ${sup}, got ${f.sup}`);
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
