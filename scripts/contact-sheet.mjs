#!/usr/bin/env node
// Renders drawings onto the app's dark card in a grid, for visual review.
//   node scripts/contact-sheet.mjs [id …]            → data/derived/contact-sheet.png
//   node scripts/contact-sheet.mjs --level L008      → all words of a level
//   node scripts/contact-sheet.mjs --out file.png …
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { readJson, rel } from './lib/common.mjs';
import { loadLexicon } from './lib/lexicon.mjs';

const args = process.argv.slice(2);
let out = rel('data', 'derived', 'contact-sheet.png');
let ids = [];
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = path.resolve(args[++i]);
  else if (args[i] === '--level') {
    // Read the level id once: an ++i inside find() would advance i for every level it checks.
    const levelId = args[++i];
    const cur = readJson(rel('content-src', 'curriculum.json'));
    const level = cur.levels.find((l) => l.id === levelId);
    if (!level) {
      console.error(`Unknown level "${levelId}".`);
      process.exit(1);
    }
    ids.push(...level.words);
  } else ids.push(args[i]);
}
const dir = rel('content-src', 'art', 'words');
if (!ids.length) ids = fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4));

const lex = loadLexicon();

const COLS = Math.min(5, ids.length);
const CELL = 272;
const CAP = 54;
const rows = Math.ceil(ids.length / COLS);
const W = COLS * CELL + 16;
const H = rows * (CELL + CAP) + 16;

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

let body = '';
ids.forEach((id, i) => {
  const f = path.join(dir, `${id}.svg`);
  const x = 8 + (i % COLS) * CELL;
  const y = 8 + Math.floor(i / COLS) * (CELL + CAP);
  body += `<rect x="${x + 4}" y="${y + 4}" width="${CELL - 8}" height="${CELL - 8}" rx="26" fill="#141c45" stroke="#2a3366" stroke-width="2"/>`;
  body += `<circle cx="${x + CELL / 2}" cy="${y + CELL / 2 - 10}" r="110" fill="url(#cardglow)"/>`;
  if (fs.existsSync(f)) {
    let svg = fs.readFileSync(f, 'utf8');
    // keep ids unique per cell
    svg = svg.replace(/id="([^"]+)"/g, `id="c${i}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#c${i}-$1)`).replace(/href="#([^"]+)"/g, `href="#c${i}-$1"`);
    const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    const vb = svg.match(/viewBox="([^"]+)"/)?.[1] ?? '0 0 256 256';
    body += `<svg x="${x + 8}" y="${y + 8}" width="${CELL - 16}" height="${CELL - 16}" viewBox="${vb}">${inner}</svg>`;
  } else {
    body += `<text x="${x + CELL / 2}" y="${y + CELL / 2}" fill="#6f7ab0" font-size="18" text-anchor="middle" font-family="Arial">missing</text>`;
  }
  const w = lex.get(id);
  body += `<text x="${x + 10}" y="${y + CELL + 18}" fill="#e9ecff" font-size="17" font-weight="700" font-family="Arial">${esc(w?.display ?? id)} <tspan fill="#a7b0de" font-weight="400">– ${esc((w?.en ?? '').split(';')[0])}</tspan></text>`;
  if (w?.mnemonic?.text) {
    const t = w.mnemonic.text.replace(/\*|\[\[|\]\]|\{(de|en):|\}/g, '');
    body += `<text x="${x + 10}" y="${y + CELL + 38}" fill="#8e7cf0" font-size="12.5" font-family="Arial">${esc(t.length > 46 ? `${t.slice(0, 45)}…` : t)}</text>`;
  }
});

const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><radialGradient id="cardglow"><stop offset="0" stop-color="#8e7cf0" stop-opacity=".22"/><stop offset="1" stop-color="#8e7cf0" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="#0b1026"/>${body}</svg>`;

const png = new Resvg(sheet, { font: { loadSystemFonts: true, defaultFontFamily: 'Arial' } }).render().asPng();
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log(`${ids.length} drawings → ${path.relative(process.cwd(), out)}`);
