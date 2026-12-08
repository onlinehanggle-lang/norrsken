// Thin wrapper around ts-fsrs 5.4.1 (FSRS-6). Cards are stored with epoch-ms dates.

import { fsrs, createEmptyCard, type Card, type FSRS, type Grade as FsrsGrade } from 'ts-fsrs';
import type { Grade } from '../types';
import { formatInterval, nextDayStart } from '../dates';

export interface StoredCard {
  due: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  /** 0 New, 1 Learning, 2 Review, 3 Relearning */
  state: number;
  last_review?: number;
}

let retention = 0.9;
let fuzz = true;
let main: FSRS = build(true);
let firstSchedule: FSRS = build(false);

function build(shortTerm: boolean): FSRS {
  return fsrs({
    request_retention: retention,
    maximum_interval: 3650,
    enable_fuzz: fuzz,
    enable_short_term: shortTerm,
    learning_steps: ['1m', '10m'],
    relearning_steps: ['10m'],
  });
}

function rebuild(): void {
  main = build(true);
  firstSchedule = build(false);
}

export function setRetention(r: number): void {
  retention = Math.min(0.97, Math.max(0.75, r));
  rebuild();
}

/** Tests turn fuzz off for repeatable intervals. */
export function setFuzz(on: boolean): void {
  fuzz = on;
  rebuild();
}

export function toStored(c: Card): StoredCard {
  return {
    due: +c.due,
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: c.elapsed_days,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? +c.last_review : undefined,
  };
}

export function fromStored(s: StoredCard): Card {
  return {
    ...s,
    due: new Date(s.due),
    last_review: s.last_review !== undefined ? new Date(s.last_review) : undefined,
  } as Card;
}

/** How a lesson went → the first rating of the new card. */
export function gradeFromLesson(missesBeforeRight: number): Grade {
  if (missesBeforeRight <= 0) return 3;
  if (missesBeforeRight === 1) return 2;
  return 1;
}

/**
 * Schedules a card created at the end of a lesson. The lesson itself was the first
 * review, so the next one is never sooner than the next learning day.
 */
export function initialSchedule(now: number, grade: Grade): StoredCard {
  const empty = createEmptyCard(new Date(now));
  const { card } = firstSchedule.next(empty, new Date(now), grade as unknown as FsrsGrade);
  const stored = toStored(card);
  const earliest = nextDayStart(now);
  if (stored.due < earliest) stored.due = earliest;
  return stored;
}

export function review(s: StoredCard, now: number, grade: Grade): StoredCard {
  return toStored(main.next(fromStored(s), new Date(now), grade as unknown as FsrsGrade).card);
}

/** Labels for the four rating buttons ("1m", "10m", "3d", …). */
export function previewIntervals(s: StoredCard, now: number): Record<Grade, string> {
  const preview = main.repeat(fromStored(s), new Date(now));
  const out = {} as Record<Grade, string>;
  for (const g of [1, 2, 3, 4] as Grade[]) {
    out[g] = formatInterval(+preview[g as unknown as FsrsGrade].card.due - now);
  }
  return out;
}

/** Probability of recalling the card right now (0 for never-reviewed cards). */
export function retrievability(s: StoredCard, now: number): number {
  if (s.state === 0) return 0;
  return main.get_retrievability(fromStored(s), new Date(now), false);
}

export function isMature(s: StoredCard): boolean {
  return s.state === 2 && s.stability >= 21;
}
