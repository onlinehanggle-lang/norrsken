// On-phone storage (IndexedDB via Dexie). The DB name is unique on the shared
// <user>.github.io origin; never reuse it for a staging copy.

import Dexie, { type Table } from 'dexie';
import type { Grade, ItemType, Mode, TimeKind, Verdict } from '../types';
import type { CardRow } from '../srs/queue';

export type LevelStatus = 'locked' | 'open' | 'taught' | 'done';

export interface LevelRow {
  id: string;
  status: LevelStatus;
  attempts: number;
  bestScore?: number;
  teachDoneAt?: number;
  doneAt?: number;
  testedOut?: 0 | 1;
}

export interface ReviewRow {
  id?: number;
  cardId: string;
  ts: number;
  day: string;
  rating: Grade;
  mode: Mode;
  verdict?: Verdict;
  /** Why an auto-check judged it so (typo, gender, article, order…). */
  reason?: string;
  overridden?: 0 | 1;
  answer?: string;
  activeMs: number;
  stateBefore: number;
  stabilityBefore: number;
  scheduledDays: number;
  retrievability?: number;
}

export interface AttemptRow {
  id?: number;
  levelId: string;
  part: 'teach' | 'practice' | 'test';
  ts: number;
  day: string;
  itemId: string;
  mode: Mode;
  correct: 0 | 1;
  firstTry: 0 | 1;
  verdict?: Verdict;
  reason?: string;
  wordId?: string;
}

export interface TimeItemRow {
  id?: number;
  day: string;
  ts: number;
  ms: number;
  kind: TimeKind;
  type: ItemType;
  levelId?: string;
  mode?: Mode;
  hour: number;
  sessionId: string;
}

export interface DailyStatsRow {
  day: string;
  activeMs: number;
  byKind: Partial<Record<TimeKind, number>>;
  byMode: Partial<Record<Mode, number>>;
  /** Active ms per hour of day (24 slots). */
  hours: number[];
  reviews: number;
  reviewsPassed: number;
  newWords: number;
  lessonItems: number;
  lessonRight: number;
  trainingDone: 0 | 1;
}

export interface SpeechLogRow {
  id?: number;
  ts: number;
  expected: string;
  heard: string[];
  verdict: string;
  override?: 'right' | 'wrong';
  itemId?: string;
  /** When each recognizer event came, in ms after the tap (see AsrTimeline). */
  timeline?: Record<string, number>;
}

export interface UserVariantRow {
  itemId: string;
  /** Extra answers the learner chose to accept. */
  variants: string[];
  /** How often a misheard form was overridden as right. */
  misheard: Record<string, number>;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

export class NorrskenDB extends Dexie {
  meta!: Table<MetaRow, string>;
  levels!: Table<LevelRow, string>;
  cards!: Table<CardRow, string>;
  reviews!: Table<ReviewRow, number>;
  attempts!: Table<AttemptRow, number>;
  timeItems!: Table<TimeItemRow, number>;
  dailyStats!: Table<DailyStatsRow, string>;
  speechLog!: Table<SpeechLogRow, number>;
  userVariants!: Table<UserVariantRow, string>;

  constructor(name = 'norrsken-v1') {
    super(name);
    this.version(1).stores({
      meta: 'key',
      levels: 'id, status',
      cards: 'id, due, kind, itemId, levelId, [suspended+due]',
      reviews: '++id, cardId, ts, day',
      attempts: '++id, levelId, day, itemId',
      timeItems: '++id, day, sessionId',
      dailyStats: 'day',
      speechLog: '++id, ts',
      userVariants: 'itemId',
    });
    // v2: attempts can be queried by time (Stats).
    this.version(2).stores({ attempts: '++id, levelId, day, itemId, ts' });
  }
}

export const db = new NorrskenDB();

export function emptyDailyStats(day: string): DailyStatsRow {
  return {
    day,
    activeMs: 0,
    byKind: {},
    byMode: {},
    hours: new Array(24).fill(0),
    reviews: 0,
    reviewsPassed: 0,
    newWords: 0,
    lessonItems: 0,
    lessonRight: 0,
    trainingDone: 0,
  };
}

/** Read-modify-write today's stats row inside the caller's transaction. */
export async function bumpDaily(day: string, fn: (row: DailyStatsRow) => void): Promise<void> {
  const row = (await db.dailyStats.get(day)) ?? emptyDailyStats(day);
  fn(row);
  await db.dailyStats.put(row);
}

export async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const row = await db.meta.get(key);
  return row ? (row.value as T) : fallback;
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value });
}
