// Loads generated content from public/content and drawings from public/art.
// The service worker precaches content and caches drawings, so all of this works offline.

import type { Catalog, LevelContent, LevelMeta, PatternSentence, Word } from './types';
import { normalize } from '../check/normalize';

const BASE = import.meta.env.BASE_URL;

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`Couldn't load ${path} (${res.status})`);
  return (await res.json()) as T;
}

let catalogP: Promise<Catalog> | null = null;
let lexiconP: Promise<Map<string, Word>> | null = null;
let patternsP: Promise<Record<string, PatternInfo>> | null = null;
const levelCache = new Map<string, Promise<LevelContent>>();
const artCache = new Map<string, Promise<string>>();

export interface PatternInfo {
  id: string;
  title: string;
  levelId: string;
  sentences: PatternSentence[];
}

export function loadCatalog(): Promise<Catalog> {
  catalogP ??= fetchJson<Catalog>('content/catalog.json');
  return catalogP;
}

export function loadLexicon(): Promise<Map<string, Word>> {
  lexiconP ??= fetchJson<Word[]>('content/lexicon.json').then((list) => new Map(list.map((w) => [w.id, w])));
  return lexiconP;
}

export function loadPatterns(): Promise<Record<string, PatternInfo>> {
  patternsP ??= fetchJson<Record<string, PatternInfo>>('content/patterns.json').catch(() => ({}));
  return patternsP;
}

export interface SoundInfo {
  id: string;
  title: string;
  words: string[];
  hint?: string;
  levelId: string;
}

let soundsP: Promise<Record<string, SoundInfo>> | null = null;
export function loadSounds(): Promise<Record<string, SoundInfo>> {
  soundsP ??= fetchJson<Record<string, SoundInfo>>('content/sounds.json').catch(() => ({}));
  return soundsP;
}

export function loadLevel(meta: LevelMeta): Promise<LevelContent> {
  let p = levelCache.get(meta.id);
  if (!p) {
    p = fetchJson<LevelContent>(`content/levels/${meta.file ?? `${meta.id}.json`}`);
    p.catch(() => levelCache.delete(meta.id));
    levelCache.set(meta.id, p);
  }
  return p;
}

/** SVG markup of a word drawing (inlined so it can use the app's fonts and the symbol library). */
export function loadArt(file: string): Promise<string> {
  let p = artCache.get(file);
  if (!p) {
    const url = `${BASE}art/${file}`;
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`art ${file}`);
      keepForOffline(url, r);
      return r.text();
    });
    p.catch(() => artCache.delete(file));
    artCache.set(file, p);
  }
  return p;
}

/**
 * The service worker caches drawings (the 'norrsken-art' route in vite.config.ts), but only for pages
 * it controls, and the first visit stays uncontrolled until a reload. Store those drawings in the
 * same cache under the same URL, so the worker finds them offline later.
 */
function keepForOffline(url: string, res: Response): void {
  if (!import.meta.env.PROD || typeof caches === 'undefined') return;
  const sw = navigator.serviceWorker;
  if (!sw || sw.controller) return;
  const copy = res.clone();
  caches
    .open('norrsken-art')
    .then((c) => c.put(url, copy))
    .catch(() => undefined);
}

export async function loadArtLib(file: string): Promise<string> {
  const res = await fetch(`${BASE}content/${file}`);
  return res.ok ? res.text() : '';
}

/** Warm the drawing cache for the given files, 4 at a time, while online. */
export async function prefetchArt(files: string[]): Promise<void> {
  const queue = files.filter((f) => !artCache.has(f));
  const worker = async () => {
    while (queue.length && navigator.onLine) {
      const f = queue.shift()!;
      await loadArt(f).catch(() => undefined);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

let formsSet: Set<string> | null = null;
/** Every known Swedish word form, normalized (used to tell "a different real word" from a typo). */
export function knownForms(lex: Map<string, Word>): Set<string> {
  if (formsSet) return formsSet;
  const s = new Set<string>();
  for (const w of lex.values()) {
    s.add(normalize(w.lemma));
    for (const f of Object.values(w.forms ?? {})) for (const part of f.split(/[,|/]/)) s.add(normalize(part));
  }
  formsSet = s;
  return s;
}
