// Shared helpers for the content scripts (Node, no build step).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SRC = path.join(ROOT, 'content-src');

export function rel(...p) {
  return path.join(ROOT, ...p);
}

export function readJson(file, fallback) {
  if (!fs.existsSync(file)) {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing ${path.relative(ROOT, file)}`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function writeJson(file, data, pretty = false) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, pretty ? `${JSON.stringify(data, null, 2)}\n` : JSON.stringify(data));
}

export function readJsonl(file) {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.trim() && !l.trim().startsWith('//'))
    .map((l, i) => {
      try {
        return JSON.parse(l);
      } catch (e) {
        throw new Error(`${path.relative(ROOT, file)}:${i + 1}: ${e.message}`);
      }
    });
}

export function readYaml(file) {
  return parseYaml(fs.readFileSync(file, 'utf8'));
}

export function listFiles(dir, re) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => re.test(f))
    .sort()
    .map((f) => path.join(dir, f));
}

/** ASCII id for a lemma: å→aa, ä→ae, ö→oe, é→e, spaces→_ (same rule as the ranking). */
export function slug(lemma) {
  return lemma
    .toLowerCase()
    .replace(/å/g, 'aa')
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/[éè]/g, 'e')
    .replace(/ü/g, 'ue')
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_~-]/g, '');
}

/** Same normalization as the app (src/lib/check/normalize.ts). */
export function normalize(s) {
  return s
    .normalize('NFC')
    .toLocaleLowerCase('sv-SE')
    .replace(/[’`´]/g, "'")
    .replace(/(\p{L})-(\p{L})/gu, '$1$2')
    .replace(/[.,!?;:"“”„«»()[\]{}…–—/\\*_·]/g, ' ')
    .replace(/(^|\s)'+|'+(\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hash8(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function levelId(n) {
  return `L${String(n).padStart(3, '0')}`;
}
