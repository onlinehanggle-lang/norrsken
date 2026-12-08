// Parsers for the three raw sources. They only parse and normalise field
// types; source-specific cleaning lives in clean.mjs. All input is treated
// as untrusted data: nothing in it is interpreted beyond its field values.
import { readText, decodeXml } from './util.mjs';

export const KELLY_PATH = 'data/raw/kelly/kelly.xml';
export const SVALEX_PATH = 'data/raw/svalex/extracted/svalex.tsv';
export const SUBS_PATH = 'data/raw/opensubtitles/sv_50k.txt';

const KELLY_POS = {
  'noun-en': ['noun', 'en'],
  'noun-ett': ['noun', 'ett'],
  'noun': ['noun', null],
  'noun-en/-ett': ['noun', null],
  'verb': ['verb', null],
  'aux verb': ['verb', null],
  'particip': ['adj', null],
  'adjective': ['adj', null],
  'adverb': ['adv', null],
  'particle': ['particle', null],
  'prep': ['prep', null],
  'pronoun': ['pron', null],
  'det': ['det', null],
  'numeral': ['num', null],
  'subj': ['subj', null],
  'conj': ['conj', null],
  'interj': ['interj', null],
  'proper name': ['propn', null],
};

export function parseKelly() {
  const xml = readText(KELLY_PATH);
  const chunks = xml.split('<LexicalEntry>').slice(1);
  const out = [];
  for (const chunk of chunks) {
    const f = {};
    const fr = chunk.split('</FormRepresentation>')[0];
    for (const m of fr.matchAll(/<feat\s+att="([^"]*)"\s+val="([^"]*)"\s*\/>/g)) {
      (f[m[1]] ||= []).push(decodeXml(m[2]).trim());
    }
    const one = (k) => (f[k] ? f[k][0] : '');
    const kpos = one('kellyPartOfSpeech');
    const map = KELLY_POS[kpos];
    if (!map) throw new Error(`unknown Kelly POS ${kpos}`);
    const wpmRaw = one('wpm');
    const wpm = wpmRaw ? Number(wpmRaw.replace(/\s/g, '').replace(',', '.')) : null;
    const id = Number(one('kellyID'));
    out.push({
      src: 'kelly',
      kellyId: id,
      word: one('writtenForm'),
      kpos,
      pos: map[0],
      gender: map[1],
      wpm: Number.isFinite(wpm) ? wpm : null,
      rawFreq: one('rawFreq') ? Number(one('rawFreq')) : null,
      band: Number(one('cefr')) || null,
      source: one('source'),
      gram: (f.gram || []).join('|'),
      formInfo: (f.formInformation || []).join('|'),
      example: (f.example || []).join('|'),
    });
  }
  return out;
}

const SVALEX_TAGS = {
  NN_UTR: ['noun', 'en'],
  NN_NEU: ['noun', 'ett'],
  NN: ['noun', null],
  NNM_UTR: ['noun', 'en'],
  VB: ['verb', null],
  vB: ['verb', null],
  JJ: ['adj', null],
  AB: ['adv', null],
  PL: ['particle', null],
  PP: ['prep', null],
  PN: ['pron', null],
  HP: ['pron', null],
  HS: ['pron', null],
  DT: ['det', null],
  HD: ['det', null],
  HA: ['adv', null],
  KN: ['conj', null],
  SN: ['subj', null],
  IE: ['subj', null], // infinitive marker "att" -> merged with the subjunction
  IN: ['interj', null],
  RG: ['num', null],
  RO: ['num', null],
  VBM_MWE: ['verb', null],
  ABM_MWE: ['adv', null],
  PPM_MWE: ['prep', null],
  PNM_MWE: ['pron', null],
  JJM_MWE: ['adj', null],
  INM_MWE: ['interj', null],
  NNM_MWE: ['noun', null],
  KNM_MWE: ['conj', null],
  SNM_MWE: ['subj', null],
  PL_MWE: ['particle', null],
  PMM_MWE: ['propn', null],
};

export const LEVELS = ['a1', 'a2', 'b1', 'b2', 'c1'];

export function parseSvalex() {
  const lines = readText(SVALEX_PATH).split(/\r?\n/).filter((l) => l.length);
  const header = lines[0].split('\t');
  const ix = (n) => {
    const i = header.indexOf(n);
    if (i < 0) throw new Error(`SVALex column ${n} missing`);
    return i;
  };
  // Per-book columns look like "A1_Nya_Mål_1@a1" (level copy) and "...@total".
  const bookCols = header
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => /^[ABC][12]_.+@(a1|a2|b1|b2|c1)$/.test(h))
    .map(({ h, i }) => ({ book: h.split('@')[0], level: h.split('@')[1], i }));
  const out = [];
  for (const line of lines.slice(1)) {
    const c = line.split('\t');
    const tag = c[1] || '';
    const word = c[0] || '';
    const map = SVALEX_TAGS[tag];
    const books = {};
    const levelBooks = { a1: 0, a2: 0, b1: 0, b2: 0, c1: 0 };
    for (const b of bookCols) {
      const v = Number(c[b.i]);
      if (v > 0) {
        books[b.book] = v;
        levelBooks[b.level] += 1;
      }
    }
    out.push({
      src: 'svalex',
      word,
      tag,
      pos: map ? map[0] : null,
      gender: map ? map[1] : null,
      mwe: tag.includes('MWE') || word.includes('_'),
      freq: Number(c[ix('total_freq@total')]),
      levelFreq: Object.fromEntries(LEVELS.map((lv) => [lv, Number(c[ix('level_freq@' + lv)])])),
      nbDoc: Object.fromEntries(LEVELS.map((lv) => [lv, Number(c[ix('nb_doc@' + lv)])])),
      nbDocTotal: Number(c[ix('nb_doc@total')]),
      books,
      nBooks: Object.keys(books).length,
      levelBooks,
    });
  }
  return { rows: out, nBooksTotal: new Set(bookCols.map((b) => b.book)).size };
}

export function parseSubs() {
  const lines = readText(SUBS_PATH).split(/\r?\n/);
  const counts = new Map();
  let total = 0;
  for (const line of lines) {
    const m = /^(\S+)\s+(\d+)\s*$/.exec(line);
    if (!m) continue;
    const n = Number(m[2]);
    total += n;
    const form = m[1].normalize('NFC');
    counts.set(form, (counts.get(form) || 0) + n);
  }
  return { counts, total };
}
