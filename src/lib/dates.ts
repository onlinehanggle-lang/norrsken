// A learning day starts at 04:00 local time (like Anki), so late-night study counts for the same day.

export const DAY_START_HOUR = 4;
const HOUR = 3_600_000;
export const DAY_MS = 24 * HOUR;

let fakeOffset = 0;
/** Debug helper: shift "now" to test day rollover. */
export function setFakeNowOffset(ms: number): void {
  fakeOffset = ms;
}
export function now(): number {
  return Date.now() + fakeOffset;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** Local calendar date of the learning day containing `ts`, as YYYY-MM-DD. */
export function dayKey(ts: number = now()): string {
  const d = new Date(ts - DAY_START_HOUR * HOUR);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Timestamp at which the learning day containing `ts` started (04:00 local). */
export function dayStart(ts: number = now()): number {
  const d = new Date(ts - DAY_START_HOUR * HOUR);
  d.setHours(DAY_START_HOUR, 0, 0, 0);
  return d.getTime();
}

/** Timestamp at which the next learning day starts. */
export function nextDayStart(ts: number = now()): number {
  const d = new Date(dayStart(ts));
  d.setDate(d.getDate() + 1); // DST-safe: calendar arithmetic
  return d.getTime();
}

export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta, 12);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

/** Whole learning days between two day keys (b - a). */
export function daysBetween(a: string, b: string): number {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  return Math.round((Date.UTC(yb, mb - 1, db) - Date.UTC(ya, ma - 1, da)) / DAY_MS);
}

export function formatMinutes(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)} s`;
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min`;
}

/** Short interval label used on rating buttons: 1m, 10m, 1d, 4d, 3w, 2mo, 1.5y. */
export function formatInterval(ms: number): string {
  const m = ms / 60_000;
  if (m < 60) return `${Math.max(1, Math.round(m))}m`;
  const h = m / 60;
  if (h < 24) return `${Math.round(h)}h`;
  const d = h / 24;
  if (d < 14) return `${Math.round(d)}d`;
  if (d < 60) return `${Math.round(d / 7)}w`;
  if (d < 365) return `${Math.round(d / 30)}mo`;
  const y = d / 365;
  return `${y < 10 ? y.toFixed(1).replace(/\.0$/, '') : Math.round(y)}y`;
}
