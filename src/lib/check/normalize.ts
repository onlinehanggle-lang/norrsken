// Text normalization shared by the speech and typing checkers.

/** Lowercase, unify quotes, strip punctuation, drop hyphens inside words, collapse spaces. */
export function normalize(s: string): string {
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

/** Remove diacritics: å→a, ä→a, ö→o, é→e, ü→u. */
export function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
}

export function tokenize(s: string): string[] {
  return s ? s.split(' ').filter(Boolean) : [];
}

const FILLERS = new Set(['öh', 'eh', 'ehm', 'mm', 'hm', 'hmm', 'äh', 'öhm', 'ah', 'eeh', 'mmm']);

export function dropFillers(tokens: string[]): string[] {
  return tokens.filter((t) => !FILLERS.has(t));
}

/**
 * Spoken forms that sound identical (or are the standard colloquial pronunciation).
 * Used only when comparing speech, never for typing.
 */
const SPOKEN_CANON: Record<string, string> = {
  mej: 'mig',
  dej: 'dig',
  sej: 'sig',
  dom: 'de',
  dem: 'de',
  nåt: 'något',
  nån: 'någon',
  nåra: 'några',
  sen: 'sedan',
  sa: 'sade',
  la: 'lade',
  skall: 'ska',
  va: 'vad',
  såna: 'sådana',
  sånt: 'sådant',
  sån: 'sådan',
  tjugoen: 'tjugoett',
  okej: 'ok',
  okey: 'ok',
  idag: 'i dag',
  imorgon: 'i morgon',
  igår: 'i går',
  ikväll: 'i kväll',
};

export function spokenCanon(token: string): string {
  return SPOKEN_CANON[token] ?? token;
}

/** Canonical token list for speech comparison: fillers dropped, homophones unified. */
export function speechTokens(s: string): string[] {
  const out: string[] = [];
  for (const t of dropFillers(tokenize(s))) {
    const c = spokenCanon(t);
    out.push(...c.split(' '));
  }
  return out;
}

/** Function words: a sentence answer may differ in these without losing a content word. */
export const FUNCTION_WORDS = new Set([
  'en', 'ett', 'den', 'det', 'de', 'och', 'att', 'i', 'på', 'av', 'till', 'för', 'med', 'om', 'som',
  'så', 'men', 'eller', 'jag', 'du', 'han', 'hon', 'vi', 'ni', 'är', 'var', 'har', 'inte', 'ju', 'väl',
  'nog', 'då', 'här', 'där', 'mig', 'dig', 'sig', 'oss', 'er', 'honom', 'henne',
]);
