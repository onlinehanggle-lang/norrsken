// The app-wide study clock: persistence into IndexedDB, DOM wiring, and a live "today" total.

import { ActiveClock, type ClockRecord } from './activeClock';
import { bumpDaily, db } from '../db/schema';
import { dayKey } from '../dates';

export const live = $state({ todayMs: 0, day: dayKey() });

let writeChain: Promise<unknown> = Promise.resolve();

function persist(r: ClockRecord): void {
  const day = dayKey(r.at);
  const hour = new Date(r.at).getHours();
  if (day === live.day) live.todayMs += r.ms;
  writeChain = writeChain
    .then(() =>
      db.transaction('rw', db.timeItems, db.dailyStats, async () => {
        await db.timeItems.add({
          day,
          ts: r.at,
          ms: Math.round(r.ms),
          kind: r.kind,
          type: r.type,
          levelId: r.levelId,
          mode: r.mode,
          hour,
          sessionId: r.sessionId,
        });
        await bumpDaily(day, (row) => {
          row.activeMs += r.ms;
          row.byKind[r.kind] = (row.byKind[r.kind] ?? 0) + r.ms;
          if (r.mode) row.byMode[r.mode] = (row.byMode[r.mode] ?? 0) + r.ms;
          row.hours[hour] = (row.hours[hour] ?? 0) + r.ms;
        });
      }),
    )
    .catch((e) => console.error('clock persist failed', e));
}

export const clock = new ActiveClock({ persist });

export async function refreshToday(): Promise<void> {
  const day = dayKey();
  const row = await db.dailyStats.get(day);
  live.day = day;
  live.todayMs = row?.activeMs ?? 0;
}

let wired = false;
/** Install global listeners that feed interactions and visibility into the clock. */
export function wireClock(): void {
  if (wired) return;
  wired = true;
  const sig = () => clock.signal();
  let lastScroll = 0;
  const onScroll = () => {
    const t = performance.now();
    if (t - lastScroll > 1000) {
      lastScroll = t;
      clock.signal();
    }
  };
  window.addEventListener('pointerdown', sig, { capture: true, passive: true });
  window.addEventListener('keydown', sig, { capture: true, passive: true });
  window.addEventListener('input', sig, { capture: true, passive: true });
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });

  const sync = () => {
    if (document.visibilityState === 'hidden') clock.pause();
    else if (document.hasFocus() || clock.audioActive) clock.resume();
  };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => clock.pause());
  document.addEventListener('freeze', () => clock.pause());
  window.addEventListener('blur', () => {
    if (!clock.audioActive) clock.pause();
  });
  window.addEventListener('focus', sync);
  window.addEventListener('pageshow', sync);
}
