#!/usr/bin/env node
// Writes content-src/lexicon/shares.json: for every word, its share of spoken Swedish
// (subtitle tokens per million / 1e6). Used for the "how much spoken Swedish you can follow" stat.
// Input: data/derived/candidates.jsonl from the ranking (local only).
import { readJsonl, rel, writeJson } from './lib/common.mjs';

const ranked = new Set(readJsonl(rel('content-src', 'lexicon', 'ranked.jsonl')).map((w) => w.id));
const shares = {};
let total = 0;
for (const c of readJsonl(rel('data', 'derived', 'candidates.jsonl'))) {
  if (!ranked.has(c.id) || !c.raw?.subsPm) continue;
  const share = c.raw.subsPm / 1e6;
  shares[c.id] = Number(share.toPrecision(3));
  total += share;
}
writeJson(rel('content-src', 'lexicon', 'shares.json'), shares, true);
console.log(`${Object.keys(shares).length} shares written; all 3000 words together cover ${(total * 100).toFixed(1)}% of subtitle tokens.`);
