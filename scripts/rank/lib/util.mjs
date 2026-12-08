// Shared helpers for the ranking pipeline (Node built-ins only).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const P = (...parts) => path.join(ROOT, ...parts);

export const COARSE_POS = ['noun', 'verb', 'adj', 'adv', 'pron', 'det', 'prep', 'conj', 'subj', 'num', 'interj', 'particle', 'phrase'];

export function readText(rel) {
  return fs.readFileSync(P(rel), 'utf8').replace(/^﻿/, '');
}

export function readJson(rel, fallback = undefined) {
  const file = P(rel);
  if (!fs.existsSync(file)) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing ${rel}`);
  }
  return JSON.parse(readText(rel));
}

// JSONL reader that tolerates blank lines and // comment lines.
export function readJsonl(rel, fallback = []) {
  const file = P(rel);
  if (!fs.existsSync(file)) return fallback;
  const out = [];
  readText(rel).split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('//')) return;
    try {
      out.push(JSON.parse(t));
    } catch (e) {
      throw new Error(`${rel}:${i + 1}: ${e.message}`);
    }
  });
  return out;
}

// TSV reader: first non-comment line is the header.
export function readTsv(rel, fallback = []) {
  const file = P(rel);
  if (!fs.existsSync(file)) return fallback;
  const lines = readText(rel).split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
  const header = lines.shift().split('\t');
  return lines.map((l) => {
    const c = l.split('\t');
    const o = {};
    header.forEach((h, i) => { o[h] = c[i] === undefined ? '' : c[i]; });
    return o;
  });
}

export function writeText(rel, text) {
  const file = P(rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
}

export function writeJsonl(rel, rows) {
  writeText(rel, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
}

const TRANSLIT = { 'å': 'aa', 'ä': 'ae', 'ö': 'oe', 'é': 'e', 'è': 'e', 'ê': 'e', 'ë': 'e', 'à': 'a', 'á': 'a', 'â': 'a', 'ü': 'ue', 'ï': 'i', 'í': 'i', 'ç': 'c', 'ñ': 'n', 'ó': 'o', 'ô': 'o', 'ø': 'oe', 'æ': 'ae', 'ú': 'u' };

export function slugify(lemma) {
  let s = lemma.toLowerCase().normalize('NFC');
  s = s.replace(/[åäöéèêëàáâüïíçñóôøæú]/g, (c) => TRANSLIT[c] || c);
  s = s.replace(/\s+/g, '_');
  s = s.replace(/[^a-z0-9_\-]/g, '');
  return s;
}

export const log10 = (x) => Math.log10(x);
export const round = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? null : Math.round(x * 10 ** d) / 10 ** d);

export function median(arr) {
  const a = arr.filter((x) => x !== null && x !== undefined && !Number.isNaN(x)).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

export function sum(arr) {
  let s = 0;
  for (const x of arr) s += x;
  return s;
}

export function groupBy(arr, fn) {
  const m = new Map();
  for (const x of arr) {
    const k = fn(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
}

export function decodeXml(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');
}
