// Validates curation/glosses*.tsv against the ranked list.
//   node scripts/rank/check-glosses.mjs [--fix-spelling]
// Checks: every ranked id (1-3200) has a gloss, no duplicate/unknown ids, at most 4 senses,
// verb senses start with "to ", allowed cefr/register values, American spelling.
import fs from 'node:fs';
import { P, readText } from './lib/util.mjs';

const FIX = process.argv.includes('--fix-spelling');
const ranked = readText('content-src/lexicon/ranked.jsonl').trim().split('\n').map((l) => JSON.parse(l));
const byId = new Map(ranked.map((r) => [r.id, r]));
const files = fs.readdirSync(P('curation')).filter((f) => /^glosses.*\.tsv$/.test(f)).sort();
// British -> American spelling (the spec itself uses American spelling, e.g. "colors")
const SPELL = [
  [/\bcolour/g, 'color'], [/\bColour/g, 'Color'], [/\bfavour/g, 'favor'], [/\bhonour/g, 'honor'], [/\bneighbour/g, 'neighbor'],
  [/\bbehaviour/g, 'behavior'], [/\bharbour/g, 'harbor'], [/\blabour/g, 'labor'], [/\bhumour/g, 'humor'], [/\brumour/g, 'rumor'],
  [/\bflavour/g, 'flavor'], [/\bvapour/g, 'vapor'], [/\bvigour/g, 'vigor'], [/\bsaviour/g, 'savior'], [/\barmour/g, 'armor'],
  [/\bendeavour/g, 'endeavor'], [/\bparlour/g, 'parlor'], [/\bodour/g, 'odor'], [/\bclamour/g, 'clamor'], [/\bglamour/g, 'glamor'],
  [/\btheatre/g, 'theater'], [/\bcentre/g, 'center'], [/\bmetre/g, 'meter'], [/\blitre/g, 'liter'], [/\bfibre/g, 'fiber'],
  [/\bkilometre/g, 'kilometer'], [/\bcentimetre/g, 'centimeter'], [/\bmillimetre/g, 'millimeter'],
  [/\b(real|recogn|organ|apolog|critic|emphas|summar|minim|maxim|special|memor|priorit|categor|util|author|character|civil|legal|modern|national|normal|optim|patron|penal|popular|real|stabil|symbol|sympath|theor|visual|util|fertil|mobil|neutral|equal|final|global|harmon|immun|industrial|ideal|jeopard|naturaliz|polar|subsid|terror|traumat)is(e|ed|es|ing|ation|ations|er|ers)\b/g, '$1iz$2'],
  [/\banalyse/g, 'analyze'], [/\bparalyse/g, 'paralyze'], [/\bcatalogue/g, 'catalog'],
  [/\bgrey/g, 'gray'], [/\bplough/g, 'plow'], [/\btyre/g, 'tire'], [/\bpyjamas/g, 'pajamas'], [/\bcheque/g, 'check'],
  [/\bdefence/g, 'defense'], [/\boffence/g, 'offense'], [/\blicence/g, 'license'], [/\bpractise/g, 'practice'],
  [/\btravell(ed|er|ers|ing)/g, 'travel$1'], [/\bcancell(ed|ing)/g, 'cancel$1'], [/\blabell(ed|ing)/g, 'label$1'],
  [/\bmodell(ed|ing)/g, 'model$1'], [/\bquarrell(ed|ing)/g, 'quarrel$1'], [/\bfuelled/g, 'fueled'], [/\bjewellery/g, 'jewelry'],
  [/\baluminium/g, 'aluminum'], [/\bmum\b/g, 'mom'], [/\bmaths\b/g, 'math'], [/\bcosy/g, 'cozy'], [/\bsceptic/g, 'skeptic'],
  [/\bmoustache/g, 'mustache'], [/\bsulphur/g, 'sulfur'], [/\bfoetus/g, 'fetus'], [/\bmanoeuvre/g, 'maneuver'],
  [/\benrol(?!l)/g, 'enroll'], [/\bfulfil(?!l)/g, 'fulfill'], [/\bskilful/g, 'skillful'], [/\bwilful/g, 'willful'],
  [/\bprogramme/g, 'program'], [/\bageing/g, 'aging'], [/\bjudgement/g, 'judgment'], [/\backnowledgement/g, 'acknowledgment'],
  [/\bspeciality/g, 'specialty'], [/\bdraught/g, 'draft'], [/\bkerb/g, 'curb'], [/\bstorey/g, 'story'],
];
const problems = [];
const seen = new Map();
let fixedCount = 0;
for (const f of files) {
  const text = readText(`curation/${f}`);
  const lines = text.split(/\r?\n/);
  let changed = false;
  lines.forEach((line, i) => {
    if (i === 0 || !line.trim()) return;
    const c = line.split('\t');
    let [id, en = '', de = '', cefr = '', register = ''] = c;
    if (FIX) {
      let en2 = en;
      for (const [re, rep] of SPELL) en2 = en2.replace(re, rep);
      if (en2 !== en) { c[1] = en2; en = en2; lines[i] = c.join('\t'); changed = true; fixedCount++; }
    }
    if (seen.has(id)) problems.push(`${f}:${i + 1} duplicate id ${id} (also in ${seen.get(id)})`);
    seen.set(id, f);
    if (!en.trim() || !de.trim()) problems.push(`${f}:${i + 1} ${id}: empty en/de`);
    if (en.split('; ').length > 4) problems.push(`${f}:${i + 1} ${id}: more than 4 English senses`);
    if (de.split('; ').length > 4) problems.push(`${f}:${i + 1} ${id}: more than 4 German senses`);
    if (cefr && !/^(A1|A2|B1|B2|C1)$/.test(cefr)) problems.push(`${f}:${i + 1} ${id}: bad cefr ${cefr}`);
    if (register && !/^(neutral|colloquial|vulgar|formal)$/.test(register)) problems.push(`${f}:${i + 1} ${id}: bad register ${register}`);
    const r = byId.get(id);
    if (r && r.pos === 'verb') {
      const bad = en.split('; ').filter((s) => !/^(to |can|shall|must|may|should|will|is |there )/.test(s));
      if (bad.length) problems.push(`${f}:${i + 1} ${id}: verb sense without "to": ${bad.join(' | ')}`);
    }
    for (const [re] of SPELL) { re.lastIndex = 0; if (re.test(en) && !FIX) { problems.push(`${f}:${i + 1} ${id}: British spelling in "${en}"`); break; } }
  });
  if (changed) fs.writeFileSync(P(`curation/${f}`), lines.join('\n'), 'utf8');
}
const missing = ranked.filter((r) => !seen.has(r.id));
const unknown = [...seen.keys()].filter((id) => !byId.has(id));
console.log(`gloss files: ${files.join(', ')}; ${seen.size} glossed ids`);
if (FIX) console.log(`spelling fixes applied: ${fixedCount}`);
console.log(`ranked ids without gloss: ${missing.length}${missing.length ? ' -> ' + missing.map((r) => `${r.rank}:${r.id}`).join(' ') : ''}`);
console.log(`glossed ids not in ranked.jsonl (buffer or stale): ${unknown.length}${unknown.length ? ' -> ' + unknown.slice(0, 60).join(' ') : ''}`);
console.log(`${problems.length} problems`);
for (const p of problems.slice(0, 200)) console.log('  ' + p);
