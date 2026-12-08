// Global app state and start-up.

import { db, type LevelRow } from './db/schema';
import { loadSettings, settings } from './settings.svelte';
import {
  loadArtLib,
  loadCatalog,
  loadLexicon,
  loadPatterns,
  loadSounds,
  type PatternInfo,
  type SoundInfo,
} from './content/loader';
import type { Catalog, Word } from './content/types';
import { syncLevels } from './progress';
import { todayQueue } from './srs/session';
import { refreshToday, wireClock } from './time/clock.svelte';
import { loadVoices, ttsSupported } from './speech/tts';
import { asrSupported } from './speech/asr';

export const app = $state({
  ready: false,
  error: '',
  levels: {} as Record<string, LevelRow>,
  dueCount: 0,
  updateReady: false,
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  /** A lesson or training session is running (updates wait until it ends). */
  sessionActive: false,
  artLib: '',
  persisted: false as boolean | null,
  catalogVersion: '',
});

/** Large, read-only content kept outside $state to avoid deep proxies. */
export const data: {
  catalog: Catalog | null;
  lexicon: Map<string, Word>;
  patterns: Record<string, PatternInfo>;
  sounds: Record<string, SoundInfo>;
} = { catalog: null, lexicon: new Map(), patterns: {}, sounds: {} };

export function caps(): { asr: boolean; tts: boolean } {
  return { asr: asrSupported && settings.speakEnabled && app.online, tts: ttsSupported };
}

export async function refreshLevels(): Promise<void> {
  const rows = await db.levels.toArray();
  app.levels = Object.fromEntries(rows.map((r) => [r.id, r]));
}

export async function refreshDue(): Promise<void> {
  app.dueCount = (await todayQueue()).length;
}

export async function initApp(): Promise<void> {
  try {
    await db.open();
    try {
      app.persisted = (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false;
    } catch {
      app.persisted = null;
    }
    await loadSettings();
    const [catalog, lexicon, patterns, sounds] = await Promise.all([
      loadCatalog(),
      loadLexicon(),
      loadPatterns(),
      loadSounds(),
    ]);
    data.catalog = catalog;
    data.lexicon = lexicon;
    data.patterns = patterns;
    data.sounds = sounds;
    app.catalogVersion = catalog.version;
    await syncLevels(catalog);
    await Promise.all([refreshLevels(), refreshDue(), refreshToday()]);
    if (catalog.artLib) app.artLib = await loadArtLib(catalog.artLib);
    wireClock();
    void loadVoices();
    window.addEventListener('online', () => (app.online = true));
    window.addEventListener('offline', () => (app.online = false));
    app.ready = true;
  } catch (e) {
    console.error(e);
    app.error = e instanceof Error ? e.message : String(e);
  }
}
