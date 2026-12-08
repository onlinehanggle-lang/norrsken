// Renders public/icons/icon.svg into the PNG sizes the PWA manifest needs.
// Run: node scripts/make-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const dir = new URL('../public/icons/', import.meta.url);
const svg = readFileSync(new URL('icon.svg', dir), 'utf8');

function render(source, size) {
  return new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng();
}

writeFileSync(new URL('icon-192.png', dir), render(svg, 192));
writeFileSync(new URL('icon-512.png', dir), render(svg, 512));

// Maskable: full-bleed square, artwork scaled into the 80% safe zone.
const inner = svg
  .replace(/^<svg[^>]*>/, '')
  .replace(/<\/svg>\s*$/, '')
  .replace('rx="112"', 'rx="0"');
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0B1026"/>
  <g transform="translate(51.2 51.2) scale(0.8)">${inner}</g>
</svg>`;
writeFileSync(new URL('icon-maskable-512.png', dir), render(maskable, 512));
console.log('icons written');
