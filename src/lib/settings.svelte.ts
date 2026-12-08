// User settings, persisted in the meta table.

import { getMeta, setMeta } from './db/schema';
import { configureTts } from './speech/tts';
import { setRetention } from './srs/scheduler';

export interface Settings {
  onboarded: boolean;
  dailyGoalMin: number;
  voiceURI: string;
  ttsRate: number;
  showGerman: boolean;
  hideVulgar: boolean;
  haptics: boolean;
  sounds: boolean;
  retention: number;
  /** Use the microphone for speak exercises (off = type instead). */
  speakEnabled: boolean;
  lastBackupAt: number;
  firstUseAt: number;
}

const DEFAULTS: Settings = {
  onboarded: false,
  dailyGoalMin: 20,
  voiceURI: '',
  ttsRate: 0.9,
  showGerman: true,
  hideVulgar: false,
  haptics: true,
  sounds: true,
  retention: 0.9,
  speakEnabled: true,
  lastBackupAt: 0,
  firstUseAt: 0,
};

export const settings = $state<Settings>({ ...DEFAULTS });

function apply(): void {
  configureTts({ voiceURI: settings.voiceURI, rate: settings.ttsRate });
  setRetention(settings.retention);
}

export async function loadSettings(): Promise<void> {
  const saved = await getMeta<Partial<Settings>>('settings', {});
  Object.assign(settings, DEFAULTS, saved);
  if (!settings.firstUseAt) settings.firstUseAt = Date.now();
  apply();
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  Object.assign(settings, patch);
  apply();
  await setMeta('settings', $state.snapshot(settings));
}
