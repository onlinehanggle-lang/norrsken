// Computes everything the Stats screen shows from the on-phone data.

import { db, type DailyStatsRow, type LevelRow } from '../db/schema';
import { addDays, dayKey, daysBetween } from '../dates';
import type { Catalog, Word } from '../content/types';
import { isMature, retrievability } from '../srs/scheduler';
import type { Mode, TimeKind } from '../types';

export const STREAK_MIN_MS = 5 * 60_000;
const MODES: Mode[] = ['speak', 'listen', 'read', 'type'];

export interface DayPoint {
  day: string;
  ms: number;
  lessons: number;
  review: number;
}

export interface StatsSnapshot {
  today: { ms: number; goalMs: number; reviews: number; passRate: number | null; newWords: number };
  last7Ms: number;
  last30Ms: number;
  totalMs: number;
  activeDays: number;
  streak: { current: number; best: number };
  series: DayPoint[];
  heat: { day: string; ms: number; future: boolean }[][];
  hours: number[];
  byKind: Partial<Record<TimeKind, number>>;
  byMode: Partial<Record<Mode, number>>;
  retention: { overall: number | null; n: number; byMode: Record<Mode, { rate: number | null; n: number }> };
  forecast: number[];
  cards: { learning: number; young: number; mature: number; leeches: number; suspended: number; total: number };
  words: { introduced: number; known: number; coverage: number };
  speech: { attempts: number; passRate: number | null; overrideRate: number | null; misheard: { expected: string; heard: string; n: number }[] };
  gender: { attempts: number; rate: number | null };
  levels: { done: number; total: number; ready: number; etaDays: number | null };
  hardest: { wordId: string; lapses: number }[];
  secondsPerCard: number | null;
}

function countsForStreak(d?: DailyStatsRow): boolean {
  return !!d && (d.activeMs >= STREAK_MIN_MS || d.trainingDone === 1);
}

export async function computeStats(opts: {
  lexicon: Map<string, Word>;
  catalog: Catalog;
  levels: Record<string, LevelRow>;
  goalMin: number;
  firstUseAt: number;
}): Promise<StatsSnapshot> {
  const t = Date.now();
  const today = dayKey(t);
  const daily = await db.dailyStats.toArray();
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const td = byDay.get(today);

  const series: DayPoint[] = [];
  for (let i = 89; i >= 0; i--) {
    const day = addDays(today, -i);
    const d = byDay.get(day);
    const k = d?.byKind ?? {};
    series.push({
      day,
      ms: d?.activeMs ?? 0,
      review: k.review ?? 0,
      lessons: (k.teach ?? 0) + (k.practice ?? 0) + (k.pron ?? 0),
    });
  }
  const sumLast = (n: number) => series.slice(-n).reduce((s, p) => s + p.ms, 0);

  // Calendar heatmap: 26 weeks, Monday-first columns, current week last.
  const todayDate = new Date(`${today}T12:00:00`);
  const dow = (todayDate.getDay() + 6) % 7; // 0 = Monday
  const start = addDays(today, -dow - 25 * 7);
  const heat: StatsSnapshot['heat'] = [];
  for (let w = 0; w < 26; w++) {
    const col = [];
    for (let d = 0; d < 7; d++) {
      const day = addDays(start, w * 7 + d);
      col.push({ day, ms: byDay.get(day)?.activeMs ?? 0, future: daysBetween(today, day) > 0 });
    }
    heat.push(col);
  }

  // Streaks
  let current = 0;
  let cursor = countsForStreak(td) ? today : addDays(today, -1);
  while (countsForStreak(byDay.get(cursor))) {
    current++;
    cursor = addDays(cursor, -1);
  }
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of [...daily].sort((a, b) => a.day.localeCompare(b.day))) {
    if (!countsForStreak(d)) continue;
    run = prev && daysBetween(prev, d.day) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d.day;
  }
  best = Math.max(best, current);

  const hours = new Array(24).fill(0);
  const byKind: Partial<Record<TimeKind, number>> = {};
  const byMode: Partial<Record<Mode, number>> = {};
  let totalMs = 0;
  let activeDays = 0;
  for (const d of daily) {
    totalMs += d.activeMs;
    if (d.activeMs > 0) activeDays++;
    d.hours?.forEach((v, i) => (hours[i] += v ?? 0));
    for (const [k, v] of Object.entries(d.byKind)) byKind[k as TimeKind] = (byKind[k as TimeKind] ?? 0) + (v ?? 0);
    for (const [k, v] of Object.entries(d.byMode)) byMode[k as Mode] = (byMode[k as Mode] ?? 0) + (v ?? 0);
  }

  // Retention over the last 30 days, counting only real reviews (not learning steps).
  const since = t - 30 * 86_400_000;
  const reviews = await db.reviews.where('ts').above(since).toArray();
  const counted = reviews.filter((r) => r.stateBefore === 2);
  const rate = (rs: typeof counted) => (rs.length ? rs.filter((r) => r.rating > 1).length / rs.length : null);
  const retentionByMode = Object.fromEntries(
    MODES.map((m) => {
      const rs = counted.filter((r) => r.mode === m);
      return [m, { rate: rate(rs), n: rs.length }];
    }),
  ) as StatsSnapshot['retention']['byMode'];
  const todayReviews = reviews.filter((r) => r.day === today);
  const timed = reviews.filter((r) => r.activeMs > 0);

  // Cards, forecast, words
  const cards = await db.cards.toArray();
  const forecast = new Array(30).fill(0);
  const c = { learning: 0, young: 0, mature: 0, leeches: 0, suspended: 0, total: cards.length };
  let known = 0;
  let coverage = 0;
  const introduced = new Set<string>();
  const hardest: { wordId: string; lapses: number }[] = [];
  for (const card of cards) {
    if (card.suspended) {
      c.suspended++;
      continue;
    }
    if (card.leech) c.leeches++;
    if (card.fsrs.state === 1 || card.fsrs.state === 3) c.learning++;
    else if (isMature(card.fsrs)) c.mature++;
    else c.young++;
    const idx = Math.max(0, daysBetween(today, dayKey(card.due)));
    if (idx < 30) forecast[idx]++;
    if (card.kind === 'word') {
      introduced.add(card.itemId);
      if (card.dir === 'u') {
        const r = retrievability(card.fsrs, t);
        known += r;
        coverage += (opts.lexicon.get(card.itemId)?.share ?? 0) * r;
      }
      if (card.dir === 'p' && card.fsrs.lapses >= 2) hardest.push({ wordId: card.itemId, lapses: card.fsrs.lapses });
    }
  }
  hardest.sort((a, b) => b.lapses - a.lapses);

  // Speech recognition
  const speech = await db.speechLog.where('ts').above(since).toArray();
  const misheardMap = new Map<string, { expected: string; heard: string; n: number }>();
  for (const s of speech) {
    if (s.override === 'right' && s.heard[0]) {
      const key = `${s.expected}→${s.heard[0]}`;
      const e = misheardMap.get(key) ?? { expected: s.expected, heard: s.heard[0], n: 0 };
      e.n++;
      misheardMap.set(key, e);
    }
  }

  // en/ett accuracy on noun production (lessons + reviews)
  const attempts = await db.attempts.where('ts').above(since).toArray();
  const nounProduce = [
    ...attempts.filter((a) => (a.mode === 'type' || a.mode === 'speak') && a.wordId && opts.lexicon.get(a.wordId)?.pos === 'noun'),
    ...reviews.filter((r) => (r.mode === 'type' || r.mode === 'speak') && r.cardId.startsWith('w:') && opts.lexicon.get(r.cardId.split(':')[1])?.pos === 'noun'),
  ];
  const genderErrors = nounProduce.filter((x) => x.reason === 'gender').length;

  // Course progress
  const total = opts.catalog.levels.length;
  const ready = opts.catalog.levels.filter((l) => l.ready).length;
  const done = Object.values(opts.levels).filter((l) => l.status === 'done').length;
  const daysUsed = Math.max(1, daysBetween(dayKey(opts.firstUseAt || t), today) + 1);
  const perDay = done / daysUsed;
  const etaDays = done >= 3 && perDay > 0 ? Math.round((total - done) / perDay) : null;

  return {
    today: {
      ms: td?.activeMs ?? 0,
      goalMs: opts.goalMin * 60_000,
      reviews: td?.reviews ?? 0,
      passRate: todayReviews.length ? todayReviews.filter((r) => r.rating > 1).length / todayReviews.length : null,
      newWords: td?.newWords ?? 0,
    },
    last7Ms: sumLast(7),
    last30Ms: sumLast(30),
    totalMs,
    activeDays,
    streak: { current, best },
    series,
    heat,
    hours,
    byKind,
    byMode,
    retention: { overall: rate(counted), n: counted.length, byMode: retentionByMode },
    forecast,
    cards: c,
    words: { introduced: introduced.size, known: Math.round(known), coverage },
    speech: {
      attempts: speech.length,
      passRate: speech.length ? speech.filter((s) => s.verdict === 'right').length / speech.length : null,
      overrideRate: speech.length ? speech.filter((s) => s.override).length / speech.length : null,
      misheard: [...misheardMap.values()].sort((a, b) => b.n - a.n).slice(0, 5),
    },
    gender: { attempts: nounProduce.length, rate: nounProduce.length ? 1 - genderErrors / nounProduce.length : null },
    levels: { done, total, ready, etaDays },
    hardest: hardest.slice(0, 8),
    secondsPerCard: timed.length ? timed.reduce((s, r) => s + r.activeMs, 0) / timed.length / 1000 : null,
  };
}
