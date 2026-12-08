// One-off curation helper: renames item ids across curation/* (whole-token matches only).
// Used to replace POS suffixes (man~noun) by English sense suffixes (man~man), following the
// brief's id convention (lag~team, var~where). Ids are meant to be stable once published;
// run this only before publication.   node scripts/rank/rename-ids.mjs
import fs from 'node:fs';
import { P } from './lib/util.mjs';

const MAP = {
  'man~noun': 'man~man',
  'fraaga~verb': 'fraaga~ask',
  'raett~noun': 'raett~court',
  'fel~noun': 'fel~mistake',
  'hem~noun': 'hem~home',
  'doed~noun': 'doed~death',
  'resa~noun': 'resa~trip',
  'fast~adj': 'fast~firm',
  'fara~verb': 'fara~travel',
  'haelsa~verb': 'haelsa~greet',
  'skada~noun': 'skada~injury',
  'ljus~adj': 'ljus~bright',
  'tro~noun': 'tro~faith',
  'hyra~noun': 'hyra~rent',
  'knapp~adj': 'knapp~scarce',
  'raa~verb': 'raa~cope',
  'vilja~noun': 'vilja~will',
  'lokal~noun': 'lokal~premises',
  'sopa~noun': 'sopa~broom',
  'moderat~noun': 'moderat~member',
  'sex~noun': 'sex~sex',
  'lista~verb': 'lista~figure',
  'mobil~adj': 'mobil~movable',
  'ringa~adj': 'ringa~slight',
  'sticka~noun': 'sticka~splinter',
  'nu~noun': 'nu~present',
  'vad~noun': 'vad~bet',
  'central~noun': 'central~hub',
  'styrka~verb': 'styrka~prove',
  'reda~noun': 'reda~order',
  'runda~verb': 'runda~round',
  'straecka~noun': 'straecka~stretch',
  'blomma~verb': 'blomma~bloom',
  'hylla~verb': 'hylla~honor',
  'skala~verb': 'skala~peel',
  'trae~verb': 'trae~thread',
  'ro~verb': 'ro~row',
};
const files = fs.readdirSync(P('curation')).filter((f) => /\.(json|jsonl|tsv)$/.test(f));
for (const f of files) {
  let t = fs.readFileSync(P(`curation/${f}`), 'utf8');
  let n = 0;
  for (const [a, b] of Object.entries(MAP)) {
    const re = new RegExp(`(?<![A-Za-z0-9_~\\-])${a.replace(/[~]/g, '\\~')}(?![A-Za-z0-9_~\\-])`, 'g');
    t = t.replace(re, () => { n++; return b; });
  }
  if (n) { fs.writeFileSync(P(`curation/${f}`), t, 'utf8'); console.log(`${f}: ${n} replacements`); }
}
