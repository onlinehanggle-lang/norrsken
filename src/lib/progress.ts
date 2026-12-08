// Level lifecycle (locked → open → taught → done) and creation of review cards.

import { bumpDaily, db, type LevelRow } from './db/schema';
import type { Catalog, LevelContent, LevelMeta } from './content/types';
import type { CardRow } from './srs/queue';
import { gradeFromLesson, initialSchedule } from './srs/scheduler';
import { dayKey } from './dates';
import type { Grade } from './types';

export const PASS_MARK = 0.8;
export const TEST_OUT_MARK = 0.9;

/** Make sure every catalog level has a row; the first unfinished level is open. */
export async function syncLevels(catalog: Catalog): Promise<void> {
  const rows = new Map((await db.levels.toArray()).map((r) => [r.id, r]));
  const puts: LevelRow[] = [];
  let prevDone = true;
  for (const l of catalog.levels) {
    let row = rows.get(l.id);
    if (!row) {
      row = { id: l.id, status: 'locked', attempts: 0 };
      puts.push(row);
    }
    if (prevDone && row.status === 'locked') {
      row.status = 'open';
      if (!puts.includes(row)) puts.push(row);
    }
    prevDone = row.status === 'done';
  }
  if (puts.length) await db.levels.bulkPut(puts);
}

function makeCard(id: string, kind: CardRow['kind'], dir: CardRow['dir'], itemId: string, levelId: string, grade: Grade, now: number): CardRow {
  const fsrs = initialSchedule(now, grade);
  return {
    id,
    kind,
    dir,
    itemId,
    levelId,
    due: fsrs.due,
    suspended: 0,
    leech: 0,
    fsrs,
    modeIdx: Math.floor(Math.random() * 2),
    recent: [],
    createdAt: now,
  };
}

/**
 * The teach part is finished: create the level's review cards (words, grammar patterns,
 * pronunciation sounds). `misses` counts wrong answers per item id before getting it right.
 */
export async function finishTeach(meta: LevelMeta, content: LevelContent, misses: Record<string, number>, now = Date.now()): Promise<number> {
  const wanted: CardRow[] = [];
  for (const wid of meta.words) {
    const g = gradeFromLesson(misses[wid] ?? 0);
    wanted.push(makeCard(`w:${wid}:u`, 'word', 'u', wid, meta.id, g, now));
    wanted.push(makeCard(`w:${wid}:p`, 'word', 'p', wid, meta.id, gradeFromLesson((misses[wid] ?? 0) + 0), now));
  }
  for (const p of content.patterns ?? []) {
    wanted.push(makeCard(`g:${p.id}`, 'grammar', 'g', p.id, meta.id, gradeFromLesson(misses[p.id] ?? 0), now));
  }
  for (const s of content.sounds ?? []) {
    wanted.push(makeCard(`s:${s.id}`, 'sound', 's', s.id, meta.id, gradeFromLesson(misses[s.id] ?? 0), now));
  }
  let newWords = 0;
  await db.transaction('rw', db.cards, db.levels, db.dailyStats, async () => {
    const existing = new Set((await db.cards.bulkGet(wanted.map((c) => c.id))).filter(Boolean).map((c) => c!.id));
    const fresh = wanted.filter((c) => !existing.has(c.id));
    if (fresh.length) await db.cards.bulkAdd(fresh);
    newWords = new Set(fresh.filter((c) => c.kind === 'word').map((c) => c.itemId)).size;
    const row = await db.levels.get(meta.id);
    if (row && row.status !== 'done') await db.levels.put({ ...row, status: 'taught', teachDoneAt: now });
    if (newWords) await bumpDaily(dayKey(now), (d) => (d.newWords += newWords));
  });
  return newWords;
}

/** The practice part is finished. Returns whether it passed; a pass opens the next level. */
export async function finishPractice(meta: LevelMeta, catalog: Catalog, score: number, now = Date.now()): Promise<boolean> {
  const passed = score >= PASS_MARK;
  await db.transaction('rw', db.levels, async () => {
    const row = (await db.levels.get(meta.id)) ?? { id: meta.id, status: 'open' as const, attempts: 0 };
    row.attempts += 1;
    row.bestScore = Math.max(row.bestScore ?? 0, score);
    if (passed) {
      row.status = 'done';
      row.doneAt ??= now;
    }
    await db.levels.put(row);
    if (passed) await openNext(meta, catalog);
  });
  return passed;
}

/** Skip a level by passing its practice directly with ≥90%. */
export async function testOut(meta: LevelMeta, content: LevelContent, catalog: Catalog, score: number, now = Date.now()): Promise<boolean> {
  if (score < TEST_OUT_MARK) {
    await db.levels.update(meta.id, { attempts: ((await db.levels.get(meta.id))?.attempts ?? 0) + 1 });
    return false;
  }
  await finishTeach(meta, content, {}, now);
  await db.transaction('rw', db.levels, async () => {
    const row = (await db.levels.get(meta.id)) ?? { id: meta.id, status: 'open' as const, attempts: 0 };
    await db.levels.put({ ...row, status: 'done', doneAt: now, testedOut: 1, attempts: row.attempts + 1, bestScore: Math.max(row.bestScore ?? 0, score) });
    await openNext(meta, catalog);
  });
  return true;
}

async function openNext(meta: LevelMeta, catalog: Catalog): Promise<void> {
  const i = catalog.levels.findIndex((l) => l.id === meta.id);
  const next = catalog.levels[i + 1];
  if (!next) return;
  const row = await db.levels.get(next.id);
  if (!row) await db.levels.put({ id: next.id, status: 'open', attempts: 0 });
  else if (row.status === 'locked') await db.levels.put({ ...row, status: 'open' });
}

/** Highest level number the learner has finished (0 if none). */
export function doneLevelNumber(catalog: Catalog, rows: Record<string, LevelRow>): number {
  let n = 0;
  for (const l of catalog.levels) if (rows[l.id]?.status === 'done') n = Math.max(n, l.n);
  return n;
}

/** The level to continue with: the first one not done. */
export function currentLevel(catalog: Catalog, rows: Record<string, LevelRow>): LevelMeta | undefined {
  return catalog.levels.find((l) => rows[l.id]?.status !== 'done');
}
