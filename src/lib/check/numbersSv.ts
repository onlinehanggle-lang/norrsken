// Swedish number words, used to match speech recognition that returns digits ("7" for "sju").

const ONES = [
  'noll', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio',
  'tio', 'elva', 'tolv', 'tretton', 'fjorton', 'femton', 'sexton', 'sjutton', 'arton', 'nitton',
];
const TENS: Record<number, string> = {
  2: 'tjugo', 3: 'trettio', 4: 'fyrtio', 5: 'femtio', 6: 'sextio', 7: 'sjuttio', 8: 'åttio', 9: 'nittio',
};

const ORDINALS: Record<number, string> = {
  1: 'första', 2: 'andra', 3: 'tredje', 4: 'fjärde', 5: 'femte', 6: 'sjätte', 7: 'sjunde', 8: 'åttonde',
  9: 'nionde', 10: 'tionde', 11: 'elfte', 12: 'tolfte', 13: 'trettonde', 14: 'fjortonde', 15: 'femtonde',
  16: 'sextonde', 17: 'sjuttonde', 18: 'artonde', 19: 'nittonde', 20: 'tjugonde', 30: 'trettionde',
};

function cross(a: string[], b: string[]): string[] {
  const out: string[] = [];
  for (const x of a) for (const y of b) out.push(x + y);
  return out;
}

function uniq(a: string[]): string[] {
  return [...new Set(a)];
}

/** All acceptable spellings of an integer 0–999 999 (en/ett variants included). */
export function numberWords(n: number): string[] {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) return [];
  if (n === 1) return ['en', 'ett'];
  if (n < 20) return [ONES[n]];
  if (n < 100) {
    const t = TENS[Math.floor(n / 10)];
    const r = n % 10;
    return r === 0 ? [t] : cross([t], numberWords(r));
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    const head = h === 1 ? ['hundra', 'etthundra', 'ethundra'] : [`${ONES[h]}hundra`];
    return r === 0 ? head : uniq(cross(head, numberWords(r)));
  }
  const th = Math.floor(n / 1000);
  const r = n % 1000;
  const head = th === 1 ? ['tusen', 'ettusen', 'etttusen'] : cross(numberWords(th).filter((w) => w !== 'en'), ['tusen']);
  if (r === 0) return uniq(head);
  // "tvåtusen femhundra" is usually written as one word but recognizers may add a space.
  return uniq([...cross(head, numberWords(r)), ...cross(head.map((h) => `${h} `), numberWords(r))]);
}

export function ordinalWord(n: number): string | undefined {
  if (ORDINALS[n]) return ORDINALS[n];
  if (n > 20 && n < 40) {
    const t = Math.floor(n / 10);
    const r = n % 10;
    if (r === 0) return ORDINALS[n];
    return `${TENS[t]}${ORDINALS[r]}`;
  }
  return undefined;
}

/**
 * Replace digit tokens in an already-normalized string with Swedish words.
 * Returns up to `limit` variant strings (en/ett ambiguity multiplies variants).
 * Handles "7", "21", "1:a" / "3:e" ordinals and "14:30" clock times.
 */
export function expandDigits(text: string, limit = 12): string[] {
  const tokens = text.split(' ');
  let variants: string[][] = [[]];
  for (const tok of tokens) {
    let opts: string[] = [tok];
    const ord = tok.match(/^(\d{1,2}):?(a|e)$/);
    const clock = tok.match(/^(\d{1,2})[:.](\d{2})$/);
    if (ord) {
      const w = ordinalWord(Number(ord[1]));
      if (w) opts = [w];
    } else if (clock) {
      const h = numberWords(Number(clock[1]));
      const m = Number(clock[2]);
      opts = m === 0 ? h : cross(h.map((x) => `${x} `), numberWords(m));
    } else if (/^\d+$/.test(tok)) {
      const w = numberWords(Number(tok));
      if (w.length) opts = w;
    }
    const next: string[][] = [];
    for (const v of variants) {
      for (const o of opts) {
        next.push([...v, o]);
        if (next.length >= limit) break;
      }
      if (next.length >= limit) break;
    }
    variants = next;
  }
  return uniq(variants.map((v) => v.join(' ').replace(/\s+/g, ' ').trim()));
}
