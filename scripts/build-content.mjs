#!/usr/bin/env node
// Builds public/content and public/art from content-src, enforcing the content rules.
//
//   node scripts/build-content.mjs          build (fails on errors)
//   node scripts/build-content.mjs --check  validate only
//   node scripts/build-content.mjs --force  build even with errors (local preview only)

import fs from 'node:fs';
import path from 'node:path';
import { optimize } from 'svgo';
import { hash8, listFiles, normalize, readJson, readYaml, rel, writeJson } from './lib/common.mjs';
import { loadLexicon } from './lib/lexicon.mjs';
import { makeAnalyzer, minLevelOf, problemsAt, stripAnnotations, swedishInMarkdown } from './lib/validate.mjs';

const CHECK = process.argv.includes('--check');
const FORCE = process.argv.includes('--force');
// Local UI testing only: treat every level with content as ready.
const ALL_READY = process.argv.includes('--all-ready');
const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

// ---------------------------------------------------------------- inputs
const lexicon = loadLexicon();
if (!lexicon.size) {
  console.error('content-src/lexicon/ranked.jsonl is missing or empty.');
  process.exit(1);
}
const curriculum = readJson(process.env.NORRSKEN_CURRICULUM ?? rel('content-src', 'curriculum.json'));
const specs = new Map((readYaml(rel('content-src', 'grammar', 'specs.yaml')) ?? []).map((s) => [s.id, s]));
const pronSpecs = new Map((readYaml(rel('content-src', 'pron', 'specs.yaml')) ?? []).map((s) => [s.id, s]));
const lessonFiles = new Map();
for (const f of [...listFiles(rel('content-src', 'pron'), /^P\d+\.yaml$/), ...listFiles(rel('content-src', 'grammar'), /^G\d+\.yaml$/)]) {
  lessonFiles.set(path.basename(f, '.yaml'), f);
}
const shares = readJson(rel('content-src', 'lexicon', 'shares.json'), {});
if (process.env.NORRSKEN_LEXICON_DIR) console.log(`(test lexicon: ${process.env.NORRSKEN_LEXICON_DIR})`);

// ---------------------------------------------------------------- word & tag levels
const wordLevel = new Map();
const tagLevel = new Map();
const placed = new Map();
for (const L of curriculum.levels) {
  for (const id of L.words) {
    if (!lexicon.has(id)) err(L.id, `unknown word id "${id}" in curriculum`);
    if (placed.has(id)) err(L.id, `word "${id}" is also placed in ${placed.get(id)}`);
    placed.set(id, L.id);
    if (!wordLevel.has(id)) wordLevel.set(id, L.n);
  }
  if (L.kind === 'grammar') {
    for (const tag of specs.get(L.ref)?.unlocks ?? []) if (!tagLevel.has(tag)) tagLevel.set(tag, L.n);
  }
  if (L.kind === 'vocab' && (L.words.length < 15 || L.words.length > 20)) err(L.id, `vocab level has ${L.words.length} words (needs 15–20)`);
}
for (const w of lexicon.values()) {
  if (!w.reserve && !placed.has(w.id)) warn('curriculum', `word "${w.id}" (#${w.rank}) isn't placed in any level`);
}

const { analyze } = makeAnalyzer(lexicon);

// Naming a verb by its dictionary form (the infinitive) is fine in explanations,
// even before the infinitive is taught as a form.
const mentionTagLevel = new Map(tagLevel);
mentionTagLevel.set('vb.inf', 0);

function checkSv(where, sv, level, opts = {}) {
  const tokens = analyze(sv);
  const probs = problemsAt(tokens, level, wordLevel, opts.mention ? mentionTagLevel : tagLevel);
  for (const p of probs) (opts.soft ? warn : err)(where, `${p} in “${stripAnnotations(sv)}”`);
  return tokens;
}

// Pronunciation examples are "seen", not taught: they only have to come from the word bank.
// Words beyond the current batch have no form tables yet, so an inflected form of a bank
// lemma (vitt, mår, tanken) is recognised by its ending.
const bankLemmas = new Set([...lexicon.values()].map((w) => normalize(w.lemma)));
function looksLikeBankForm(tok) {
  for (const suf of ['en', 'et', 'na', 'ar', 'or', 'er', 'r', 'n', 't', 'a']) {
    if (tok.length <= suf.length + 1 || !tok.endsWith(suf)) continue;
    const stem = tok.slice(0, -suf.length);
    if (bankLemmas.has(stem) || bankLemmas.has(stem.replace(/(\p{L})\1$/u, '$1'))) return true;
  }
  return false;
}
function bankCheck(where, sv) {
  for (const t of analyze(sv)) if (!t.cands.length && !looksLikeBankForm(t.token)) warn(where, `“${t.token}” isn't in the word bank`);
}

// [[…]] Swedish spans in explanations, notes and cues.
function checkMd(where, md, level, ctx) {
  for (const s of swedishInMarkdown(md)) {
    if (ctx.pron) bankCheck(where, s);
    else checkSv(where, s, level, { mention: true });
  }
}

// ---------------------------------------------------------------- style
// Lessons teach by showing: every card leads with one big, short line, then examples.
// Explanations stay tiny; anything longer belongs in examples or practice.
const STYLE = { cardWords: 30, bigWords: 10, sentenceWords: 14, introWords: 20, noteWords: 12 };
const visible = (s) =>
  String(s ?? '')
    .replace(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, '$1')
    .replace(/\{(?:de|en):([^}]+)\}/g, '$1');
const countWords = (s) =>
  visible(s)
    .split(/\s+/)
    .filter((w) => /[\p{L}\d]/u.test(w)).length;
function longSentences(s) {
  // Punctuation inside a Swedish span doesn't end the English sentence around it.
  const flat = String(s ?? '').replace(/\[\[[^\]]*\]\]/g, (m) => m.replace(/[.!?:;]/g, ''));
  return flat
    .split(/(?<=[.!?:;])\s+|\n+/)
    .map((x) => x.replace(/^\s*(?:[-•]|\d+\.)\s+/, ''))
    .filter((x) => countWords(x) > STYLE.sentenceWords);
}
function styleCheck(at, kind, b) {
  const prose = [b.title, b.big, b.md, ...(kind === 'sound' ? [b.de, b.en] : [])];
  const n = prose.reduce((sum, p) => sum + countWords(p), 0);
  if (!b.big) warn(at, 'card has no big line');
  else if (countWords(b.big) > STYLE.bigWords) warn(at, `big line has ${countWords(b.big)} words (max ${STYLE.bigWords})`);
  if (n > STYLE.cardWords) warn(at, `${n} words of explanation (max ${STYLE.cardWords}) – show it with examples instead`);
  for (const p of [b.big, b.md]) for (const x of longSentences(p)) warn(at, `long sentence (${countWords(x)} words, max ${STYLE.sentenceWords}): “${visible(x).trim().slice(0, 60)}…”`);
  for (const r of b.rows ?? []) if (r?.note && countWords(r.note) > STYLE.noteWords) warn(at, `row note too long: “${visible(r.note).slice(0, 50)}…”`);
  for (const r of b.items ?? []) if (r?.note && countWords(r.note) > STYLE.noteWords) warn(at, `example note too long: “${visible(r.note).slice(0, 50)}…”`);
}

function wordReady(w) {
  if (!w) return false;
  const inflects = w.pos === 'noun' || w.pos === 'verb' || w.pos === 'adj';
  return !!(w.mnemonic?.text && w.art && (!inflects || w.forms) && (w.ipa || w.pron));
}

// ---------------------------------------------------------------- items
const MODES = ['type', 'speak', 'read', 'listen', 'speakAloud'];

function toItem(raw, id, where, level, ctx) {
  const mode = MODES.find((m) => raw[m]);
  if (!mode) {
    err(where, `item has no mode (${MODES.join('/')})`);
    return null;
  }
  const b = raw[mode];
  if (!b.sv) {
    err(where, 'item without sv');
    return null;
  }
  const svList = [b.sv, ...(b.accept ?? [])];
  if (!ctx.pron) for (const s of svList) checkSv(where, s, level);
  else bankCheck(where, b.sv);
  if (b.promptSv && !ctx.pron) checkSv(where, b.promptSv, level);
  for (const f of ['note', 'cue']) if (b[f]) checkMd(`${where} ${f}`, b[f], level, ctx);
  if (b.note && countWords(b.note) > STYLE.noteWords) warn(where, `note has ${countWords(b.note)} words (max ${STYLE.noteWords})`);
  const plain = stripAnnotations(b.sv);
  const isSentence = plain.trim().split(/\s+/).length > 2;
  const item = {
    id,
    mode: mode === 'speakAloud' ? 'speak' : mode,
    kind: ctx.pron ? 'sound' : isSentence ? 'sentence' : 'word',
    sv: svList.map(stripAnnotations),
  };
  if (b.en) item.en = b.en;
  if (b.de) item.de = b.de;
  if (b.note) item.note = b.note;
  if (b.cue) item.cue = b.cue;
  if (b.focus) item.focus = b.focus;
  if (b.wordId) item.wordId = b.wordId;
  if (mode === 'type' || mode === 'speak') {
    if (b.promptSv) item.promptSv = stripAnnotations(b.promptSv);
    else if (b.en) item.promptEn = b.en;
    else err(where, 'type/speak item needs en (or promptSv for a transform)');
  }
  if (mode === 'read' || mode === 'listen' || mode === 'speakAloud') item.promptSv = stripAnnotations(b.promptSv ?? b.sv);
  if (mode === 'speakAloud') item.speakAloud = true;
  if (ctx.pron && b.soundId) item.soundId = b.soundId;
  return item;
}

// ---------------------------------------------------------------- teach steps
function lookupGloss(word) {
  const k = normalize(word);
  for (const w of lexicon.values()) if (normalize(w.lemma) === k || normalize(w.display) === k) return w.en.split(';')[0];
  return undefined;
}

function toSteps(teach, where, level, ctx) {
  const steps = [];
  teach.forEach((raw, i) => {
    const at = `${where} teach[${i}]`;
    const kind = Object.keys(raw)[0];
    const b = raw[kind];
    const mdCheck = (md) => checkMd(at, md, level, ctx);
    if (b?.title) mdCheck(b.title);
    if (b?.big) mdCheck(b.big);
    if (kind !== 'words' && kind !== 'practice') styleCheck(at, kind, b);
    switch (kind) {
      case 'text':
      case 'rule':
        mdCheck(b.md);
        steps.push({ k: kind, title: b.title, big: b.big, md: b.md });
        break;
      case 'compare':
        mdCheck(b.md);
        for (const r of b.rows) {
          if (ctx.pron) bankCheck(at, r.sv);
          else checkSv(at, r.sv, level);
          if (r.note) mdCheck(r.note);
        }
        steps.push({ k: 'compare', title: b.title, big: b.big, md: b.md, rows: b.rows.map((r) => ({ ...r, sv: stripAnnotations(r.sv) })) });
        break;
      case 'table':
        mdCheck(b.md);
        for (const row of b.rows) for (const cell of row) mdCheck(cell);
        steps.push({ k: 'table', title: b.title, big: b.big, md: b.md, head: b.head, rows: b.rows });
        break;
      case 'examples':
        mdCheck(b.md);
        for (const ex of b.items) {
          if (ctx.pron) bankCheck(at, ex.sv);
          else checkSv(at, ex.sv, level);
          if (ex.note) mdCheck(ex.note);
        }
        steps.push({ k: 'examples', title: b.title, big: b.big, md: b.md, items: b.items.map((x) => ({ ...x, sv: stripAnnotations(x.sv) })) });
        break;
      case 'sound': {
        mdCheck(b.md);
        const examples = (b.examples ?? []).map((e) => {
          const [sv, en] = String(e).split('|');
          const gloss = en ?? lookupGloss(sv);
          bankCheck(at, sv);
          if (!en && !gloss) warn(at, `example “${sv}” has no meaning (add one with |)`);
          return { sv, en: gloss ?? '' };
        });
        steps.push({ k: 'sound', title: b.title, letters: b.letters, ipa: b.ipa, big: b.big, md: b.md, de: b.de, en: b.en, examples });
        break;
      }
      case 'words':
        for (const id of b) {
          if (!lexicon.has(id)) err(at, `unknown word id "${id}"`);
          steps.push({ k: 'word', id });
        }
        break;
      case 'practice': {
        const items = (b.items ?? []).map((it, j) => toItem(it, `${ctx.levelId}:t${i}.${j}`, `${at}.items[${j}]`, level, ctx)).filter(Boolean);
        steps.push({ k: 'practice', title: b.title, items });
        break;
      }
      default:
        err(at, `unknown step type "${kind}"`);
    }
  });
  return steps;
}

// ---------------------------------------------------------------- art
// Runs before the level loop: a word only counts as ready once its drawing is known (w.art).
// floatPrecision 2 keeps small arcs and scale() values exact; removeUseless off keeps the
// zero-length round-cap segments the drawings use as dots.
const svgoConfig = (prefix) => ({
  multipass: true,
  floatPrecision: 2,
  plugins: [
    { name: 'preset-default', params: { overrides: { cleanupIds: false, convertPathData: { removeUseless: false } } } },
    { name: 'prefixIds', params: { prefix, delim: '-' } },
  ],
});
const artOut = [];
let artLibFile;
const libSrc = rel('content-src', 'art', 'lib.svg');
if (fs.existsSync(libSrc)) {
  const lib = fs.readFileSync(libSrc, 'utf8');
  artLibFile = `art-lib.${hash8(lib)}.svg`;
  artOut.push({ to: rel('public', 'content', artLibFile), text: lib });
}
for (const w of lexicon.values()) {
  const f = rel('content-src', 'art', 'words', `${w.id}.svg`);
  if (!fs.existsSync(f)) {
    delete w.art;
    continue;
  }
  const raw = fs.readFileSync(f, 'utf8');
  const prefix = `w${hash8(w.id).slice(0, 6)}`;
  let svg;
  try {
    svg = optimize(raw, svgoConfig(prefix)).data;
  } catch (e) {
    err(`art/${w.id}.svg`, `invalid SVG: ${e.message}`);
    continue;
  }
  if (svg.length > 8192) warn(`art/${w.id}.svg`, `${svg.length} bytes after optimizing (budget 4 KB)`);
  w.art = `${w.id}.${hash8(svg)}.svg`;
  artOut.push({ to: rel('public', 'art', w.art), text: svg });
}

// ---------------------------------------------------------------- levels
const patterns = {};
const sounds = {};
const levelOut = [];
const catalogLevels = [];

for (const L of curriculum.levels) {
  const meta = { id: L.id, n: L.n, kind: L.kind, title: L.title, stage: L.stage, words: L.words, ready: false, file: `${L.id}.json` };
  if (L.ref) meta.ref = L.ref;
  if (L.subtitle) meta.subtitle = L.subtitle;
  const content = { id: L.id, kind: L.kind, title: L.title, subtitle: L.subtitle, teach: [], practice: [] };

  if (L.kind === 'vocab') {
    const missing = L.words.filter((id) => !wordReady(lexicon.get(id)));
    meta.ready = missing.length === 0;
    if (meta.ready) {
      for (const id of L.words) {
        const ex = lexicon.get(id).example;
        if (ex?.sv) checkSv(`${L.id} example of ${id}`, ex.sv, L.n, { soft: true });
      }
    }
  } else {
    const file = lessonFiles.get(L.ref);
    if (file) {
      const y = readYaml(file);
      const ctx = { pron: L.kind === 'pron', levelId: L.id };
      const where = `${L.ref}`;
      for (const id of y.introduces ?? []) if (!L.words.includes(id)) err(where, `introduces "${id}" but the curriculum doesn't place it here`);
      content.intro = y.intro;
      if (y.intro) checkMd(`${where} intro`, y.intro, L.n, ctx);
      if (countWords(y.intro) > STYLE.introWords) warn(`${where} intro`, `${countWords(y.intro)} words (max ${STYLE.introWords})`);
      for (const x of longSentences(y.intro)) warn(`${where} intro`, `long sentence (${countWords(x)} words): “${visible(x).trim().slice(0, 60)}…”`);
      content.teach = toSteps(y.teach ?? [], where, L.n, ctx);
      content.practice = (y.practice ?? []).map((it, j) => toItem(it, `${L.id}:p${j}`, `${where} practice[${j}]`, L.n, ctx)).filter(Boolean);
      if (content.practice.length < (ctx.pron ? 12 : 20)) warn(where, `only ${content.practice.length} practice items`);
      for (const p of y.patterns ?? []) {
        const pat = (patterns[p.id] ??= { id: p.id, title: p.title, levelId: L.id, sentences: [] });
        content.patterns ??= [];
        content.patterns.push({ id: p.id, title: p.title, md: p.md, sentences: [] });
        if (p.md) checkMd(`${where} pattern ${p.id}`, p.md, L.n, ctx);
        addSentences(p.id, p.sentences ?? [], `${where} pattern ${p.id}`, L.n);
        if (pat.sentences.length < 8) warn(where, `pattern ${p.id} has only ${pat.sentences.length} sentences`);
      }
      for (const [pid, list] of Object.entries(y.addSentences ?? {})) {
        if (!patterns[pid]) err(where, `addSentences: unknown pattern "${pid}"`);
        else addSentences(pid, list, `${where} addSentences ${pid}`, L.n);
      }
      for (const s of y.sounds ?? []) {
        for (const w of s.words ?? []) bankCheck(`${where} sound ${s.id}`, w);
        sounds[s.id] = { id: s.id, title: s.title, words: s.words, hint: s.hint, levelId: L.id };
        content.sounds ??= [];
        content.sounds.push({ id: s.id, title: s.title, words: s.words, hint: s.hint });
      }
      const introducedReady = L.words.every((id) => wordReady(lexicon.get(id)));
      if (!introducedReady) warn(where, `introduced words aren't all finished (mnemonic, drawing, forms)`);
      meta.ready = introducedReady;
    }
  }
  catalogLevels.push(meta);
  levelOut.push(content);
}

function addSentences(pid, list, where, level) {
  const pat = patterns[pid];
  list.forEach((s, i) => {
    const tokens = checkSv(`${where}[${i}]`, s.sv, level);
    for (const a of s.accept ?? []) checkSv(`${where}[${i}] accept`, a, level);
    const words = [...new Set(tokens.flatMap((t) => t.cands.slice(0, 1).map((c) => c.id)))];
    pat.sentences.push({
      id: `${pid}:${pat.sentences.length}`,
      sv: stripAnnotations(s.sv),
      en: s.en,
      accept: s.accept?.map(stripAnnotations),
      focus: s.focus,
      words,
      minLevel: Math.max(level, minLevelOf(tokens, wordLevel, tagLevel)),
    });
  });
}

// A level after a missing one stays unavailable to keep the path in order.
let blocked = false;
for (const m of catalogLevels) {
  if (ALL_READY && (m.kind === 'vocab' || lessonFiles.has(m.ref))) m.ready = true;
  if (blocked) m.ready = false;
  if (!m.ready) blocked = true;
}

// ---------------------------------------------------------------- ids lock
const lockFile = process.env.NORRSKEN_LEXICON_DIR ? rel('data', 'derived', 'test-ids.lock.json') : rel('content-src', 'ids.lock.json');
const lock = readJson(lockFile, { words: [], patterns: [], sounds: [] });
for (const id of lock.words) if (!lexicon.has(id)) err('ids.lock', `word id "${id}" disappeared (review cards use it)`);
for (const id of lock.patterns) if (!patterns[id]) err('ids.lock', `pattern "${id}" disappeared`);
for (const id of lock.sounds) if (!sounds[id]) err('ids.lock', `sound "${id}" disappeared`);

// ---------------------------------------------------------------- report
// --only G03 (or L011): print only messages about that lesson/level.
const onlyIdx = process.argv.indexOf('--only');
const only = onlyIdx > 0 ? process.argv[onlyIdx + 1] : null;
const shown = (m) => !only || m.startsWith(`${only} `) || m.startsWith(`${only}:`);
for (const w of warnings) if (shown(w)) console.warn(`  warn  ${w}`);
for (const e of errors) if (shown(e)) console.error(`  ERROR ${e}`);
if (only) {
  const mine = errors.filter(shown).length;
  console.log(`\n${only}: ${mine} errors, ${warnings.filter(shown).length} warnings`);
  if (CHECK) process.exit(mine ? 1 : 0);
}
const readyCount = catalogLevels.filter((l) => l.ready).length;
console.log(`\n${lexicon.size} words · ${catalogLevels.length} levels (${readyCount} ready) · ${Object.keys(patterns).length} patterns · ${artOut.length} drawings`);
console.log(`${errors.length} errors, ${warnings.length} warnings`);
if (CHECK) process.exit(errors.length ? 1 : 0);
if (errors.length && !FORCE) {
  console.error('\nBuild stopped. Fix the errors above (or use --force for a local preview).');
  process.exit(1);
}

// ---------------------------------------------------------------- write
fs.rmSync(rel('public', 'content'), { recursive: true, force: true });
fs.rmSync(rel('public', 'art'), { recursive: true, force: true });
for (const a of artOut) {
  fs.mkdirSync(path.dirname(a.to), { recursive: true });
  fs.writeFileSync(a.to, a.text);
}
const KEEP = ['id', 'rank', 'lemma', 'display', 'pos', 'gender', 'en', 'de', 'cefr', 'register', 'forms', 'cls', 'ipa', 'accent', 'pron', 'cognate', 'example', 'mnemonic', 'art', 'accept', 'promptEn'];
const lexOut = [...lexicon.values()]
  .filter((w) => !w.reserve || placed.has(w.id))
  .map((w) => {
    const o = {};
    for (const k of KEEP) if (w[k] !== undefined && w[k] !== null) o[k] = w[k];
    o.level = placed.get(w.id);
    if (shares[w.id]) o.share = shares[w.id];
    if (o.example) o.example = { sv: stripAnnotations(o.example.sv), en: o.example.en };
    return o;
  });
writeJson(rel('public', 'content', 'lexicon.json'), lexOut);
for (const c of levelOut) writeJson(rel('public', 'content', 'levels', `${c.id}.json`), c);
writeJson(rel('public', 'content', 'patterns.json'), patterns);
writeJson(rel('public', 'content', 'sounds.json'), sounds);
const version = `${new Date().toISOString().slice(0, 10)}.${hash8(JSON.stringify(catalogLevels) + JSON.stringify(lexOut)).slice(0, 4)}`;
writeJson(rel('public', 'content', 'catalog.json'), {
  version,
  builtAt: new Date().toISOString(),
  levels: catalogLevels,
  stages: curriculum.stages,
  artLib: artLibFile,
  wordCount: lexOut.length,
});
writeJson(
  lockFile,
  {
    words: [...new Set([...lock.words, ...lexOut.map((w) => w.id)])].sort(),
    patterns: [...new Set([...lock.patterns, ...Object.keys(patterns)])].sort(),
    sounds: [...new Set([...lock.sounds, ...Object.keys(sounds)])].sort(),
  },
  true,
);
console.log(`Wrote public/content (version ${version}).`);
void pronSpecs;
