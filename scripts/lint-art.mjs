#!/usr/bin/env node
// Checks word drawings against content-src/art/STYLE.md.
//   node scripts/lint-art.mjs            all drawings
//   node scripts/lint-art.mjs hund hus   specific ones
// Exit code 1 if any drawing has errors.
import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { rel } from './lib/common.mjs';

const PALETTE = new Set(
  [
    '#3DDBB0', '#1E8F70', '#8E7CF0', '#5A47B8', '#F38BC2', '#B0538A', '#5BC8F5', '#2A86B5', '#FFD66B', '#C79A2E',
    '#FF6B81', '#B83A50', '#6BCB77', '#3A8A45', '#C98B4A', '#8A5A2A', '#FFF4E0', '#C9B48F', '#FFFFFF', '#AEB6D9',
    '#B8C0E0', '#7680A8', '#2A3366', '#1B1F3B', '#F6CFA8', '#B5835A', '#D9A273', '#9A6A40', '#9C6440', '#5E3A22',
    '#3B2A20', '#22160F', '#F2CF6B', '#B08F2E', '#D9653B', '#8F3A1C', '#0B1026',
  ].map((c) => c.toUpperCase()),
);
const FORBIDDEN = ['image', 'foreignObject', 'script', 'style', 'filter', 'feGaussianBlur', 'a', 'iframe'];

const dir = rel('content-src', 'art', 'words');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dir).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4));

let failed = 0;
for (const id of ids) {
  const file = path.join(dir, `${id}.svg`);
  const errors = [];
  const warns = [];
  if (!fs.existsSync(file)) {
    console.log(`✗ ${id}: missing`);
    failed++;
    continue;
  }
  const svg = fs.readFileSync(file, 'utf8');
  const root = svg.match(/<svg\b[^>]*>/)?.[0] ?? '';
  if (!/viewBox="0 0 256 256"/.test(root)) errors.push('root needs viewBox="0 0 256 256"');
  if (/\s(width|height)="/.test(root)) warns.push('root has width/height (remove them)');
  for (const el of FORBIDDEN) if (new RegExp(`<${el}[\\s>/]`).test(svg)) errors.push(`<${el}> isn't allowed`);
  if (svg.length > 8192) errors.push(`${svg.length} bytes (hard limit 8 KB)`);
  else if (svg.length > 4096) warns.push(`${svg.length} bytes (target ≤ 4 KB)`);
  const elements = (svg.match(/<[a-zA-Z][^>]*>/g) ?? []).length;
  if (elements > 90) warns.push(`${elements} elements (target ≤ 60)`);
  const colors = [...svg.matchAll(/(?:fill|stroke|stop-color)="(#[0-9a-fA-F]{3,8})"/g)].map((m) => m[1].toUpperCase());
  const off = [...new Set(colors.filter((c) => !PALETTE.has(c)))];
  if (off.length) warns.push(`colors outside the palette: ${off.join(', ')}`);
  for (const t of svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)) {
    if (!/Space Grotesk/.test(t[1]) && !/<g[^>]*Space Grotesk/.test(svg)) warns.push(`text "${t[2]}" without the Space Grotesk font`);
    if (t[2].length > 18) warns.push(`bubble text "${t[2]}" is long (≤ 18 characters)`);
  }

  try {
    const img = new Resvg(svg, { fitTo: { mode: 'width', value: 256 }, font: { loadSystemFonts: true } }).render();
    const { width, height } = img;
    const px = img.pixels;
    let solid = 0;
    let edge = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const a = px[(y * width + x) * 4 + 3];
        if (a > 200) {
          solid++;
          if (x < 6 || y < 6 || x >= width - 6 || y >= height - 6) edge++;
        }
      }
    }
    const coverage = solid / (width * height);
    if (coverage < 0.08) errors.push(`almost blank (${Math.round(coverage * 100)}% covered)`);
    if (coverage > 0.75) warns.push(`very full (${Math.round(coverage * 100)}% covered)`);
    if (edge > 40) warns.push(`touches the edge (${edge} px in the 6 px margin)`);
  } catch (e) {
    errors.push(`doesn't render: ${e.message}`);
  }

  if (errors.length) failed++;
  const mark = errors.length ? '✗' : warns.length ? '!' : '✓';
  if (errors.length || warns.length) console.log(`${mark} ${id}: ${[...errors, ...warns].join('; ')}`);
}
console.log(`\n${ids.length} drawings checked, ${failed} with errors.`);
process.exit(failed ? 1 : 0);
