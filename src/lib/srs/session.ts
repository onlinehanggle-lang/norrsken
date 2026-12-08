// Daily-training data access: today's queue and recording a review.

import { bumpDaily, db } from '../db/schema';
import { dayKey, nextDayStart } from '../dates';
import type { Grade, Mode, Verdict } from '../types';
import { orderQueue, type CardRow } from './queue';
import { retrievability, review } from './scheduler';

export const LEECH_LAPSES = 8;

export async function todayQueue(now = Date.now()): Promise<CardRow[]> {
  const dayEnd = nextDayStart(now);
  const cards = await db.cards.where('[suspended+due]').between([0, 0], [0, dayEnd], true, false).toArray();
  const reviewedToday = new Set((await db.reviews.where('day').equals(dayKey(now)).toArray()).map((r) => r.cardId));
  return orderQueue(cards, { reviewedToday, dayEnd });
}

export interface ReviewInfo {
  mode: Mode;
  verdict?: Verdict;
  reason?: string;
  overridden?: boolean;
  answer?: string;
  activeMs: number;
  sentenceId?: string;
}

/** Apply a rating: schedule the card, log the review, update today's stats. */
export async function recordReview(card: CardRow, grade: Grade, info: ReviewInfo, now = Date.now()): Promise<CardRow> {
  const before = card.fsrs;
  const r = retrievability(before, now);
  const fsrs = review(before, now, grade);
  const recent = info.sentenceId ? [...card.recent, info.sentenceId].slice(-6) : card.recent;
  const updated: CardRow = {
    ...card,
    fsrs,
    due: fsrs.due,
    modeIdx: card.modeIdx + 1,
    lastReview: now,
    recent,
    leech: fsrs.lapses >= LEECH_LAPSES ? 1 : card.leech,
  };
  const day = dayKey(now);
  await db.transaction('rw', db.cards, db.reviews, db.dailyStats, async () => {
    await db.cards.put(updated);
    await db.reviews.add({
      cardId: card.id,
      ts: now,
      day,
      rating: grade,
      mode: info.mode,
      verdict: info.verdict,
      reason: info.reason,
      overridden: info.overridden ? 1 : 0,
      answer: info.answer,
      activeMs: Math.round(info.activeMs),
      stateBefore: before.state,
      stabilityBefore: before.stability,
      scheduledDays: fsrs.scheduled_days,
      retrievability: r,
    });
    await bumpDaily(day, (d) => {
      d.reviews += 1;
      if (grade > 1) d.reviewsPassed += 1;
    });
  });
  return updated;
}

export async function markTrainingDone(now = Date.now()): Promise<void> {
  await bumpDaily(dayKey(now), (d) => (d.trainingDone = 1));
}

export async function setSuspended(cardId: string, suspended: boolean): Promise<void> {
  await db.cards.update(cardId, { suspended: suspended ? 1 : 0 });
}
