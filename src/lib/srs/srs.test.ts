import { beforeAll, describe, expect, it } from 'vitest';
import {
  initialSchedule,
  previewIntervals,
  retrievability,
  review,
  setFuzz,
  gradeFromLesson,
} from './scheduler';
import { orderQueue, nextMode, type CardRow } from './queue';
import { pickSentence, type PatternSentence } from './grammar';
import { dayKey, nextDayStart } from '../dates';

beforeAll(() => setFuzz(false));

const NOW = new Date(2026, 11, 7, 18, 0, 0).getTime();

describe('scheduler', () => {
  it('maps lesson results to a first grade', () => {
    expect(gradeFromLesson(0)).toBe(3);
    expect(gradeFromLesson(1)).toBe(2);
    expect(gradeFromLesson(3)).toBe(1);
  });

  it('schedules a new card no sooner than the next learning day', () => {
    for (const g of [1, 2, 3, 4] as const) {
      const c = initialSchedule(NOW, g);
      expect(c.due).toBeGreaterThanOrEqual(nextDayStart(NOW));
      expect(c.state).toBe(2);
    }
    expect(initialSchedule(NOW, 4).due).toBeGreaterThan(initialSchedule(NOW, 3).due);
  });

  it('puts a failed review into a 10-minute relearning step', () => {
    const c = initialSchedule(NOW, 3);
    const later = c.due + 1000;
    const failed = review(c, later, 1);
    expect(failed.state).toBe(3);
    expect(failed.due - later).toBe(10 * 60_000);
    expect(failed.lapses).toBe(1);
  });

  it('labels the rating buttons', () => {
    const c = initialSchedule(NOW, 3);
    const p = previewIntervals(c, c.due);
    expect(p[1]).toBe('10m');
    expect(p[3]).toMatch(/d|w/);
  });

  it('reports retrievability', () => {
    const c = initialSchedule(NOW, 3);
    expect(retrievability(c, c.due)).toBeGreaterThan(0.5);
    expect(retrievability(c, c.due + 365 * 86_400_000)).toBeLessThan(retrievability(c, c.due));
  });
});

function card(id: string, kind: CardRow['kind'], dir: CardRow['dir'], due: number, state = 2): CardRow {
  return {
    id,
    kind,
    dir,
    itemId: id.split(':')[1],
    levelId: 'L008',
    due,
    suspended: 0,
    leech: 0,
    fsrs: { due, stability: 5, difficulty: 5, elapsed_days: 0, scheduled_days: 5, learning_steps: 0, reps: 2, lapses: 0, state },
    modeIdx: 0,
    recent: [],
    createdAt: 0,
  };
}

describe('orderQueue', () => {
  const dayEnd = nextDayStart(NOW);
  it('shows only one of a word’s two cards per day', () => {
    const q = orderQueue([card('w:hund:u', 'word', 'u', NOW - 5), card('w:hund:p', 'word', 'p', NOW - 10)], {
      reviewedToday: new Set(),
      dayEnd,
    });
    expect(q.map((c) => c.id)).toEqual(['w:hund:p']);
  });
  it('skips a word whose sibling was already reviewed today', () => {
    const q = orderQueue([card('w:hund:u', 'word', 'u', NOW - 5)], { reviewedToday: new Set(['w:hund:p']), dayEnd });
    expect(q).toHaveLength(0);
  });
  it('interleaves grammar cards', () => {
    const words = ['a', 'b', 'c', 'd', 'e', 'f'].map((w, i) => card(`w:${w}:u`, 'word', 'u', NOW - 100 + i));
    const grammar = [card('g:v2:g', 'grammar', 'g', NOW - 50), card('g:neg:g', 'grammar', 'g', NOW - 40)];
    const q = orderQueue([...grammar, ...words], { reviewedToday: new Set(), dayEnd });
    expect(q.map((c) => c.kind)).toEqual(['word', 'word', 'word', 'grammar', 'word', 'word', 'word', 'grammar']);
  });
  it('falls back to typing when speech recognition is unavailable', () => {
    const c = card('w:hund:p', 'word', 'p', NOW);
    c.modeIdx = 1;
    expect(nextMode(c, { asr: true, tts: true })).toBe('speak');
    expect(nextMode(c, { asr: false, tts: true })).toBe('type');
  });
});

describe('pickSentence', () => {
  const sentences: PatternSentence[] = [
    { id: 's1', sv: 'Idag äter jag.', en: 'Today I eat.', words: ['idag', 'aeta', 'jag'], minLevel: 12 },
    { id: 's2', sv: 'Nu sover hon.', en: 'Now she sleeps.', words: ['nu', 'sova', 'hon'], minLevel: 20 },
    { id: 's3', sv: 'Där bor vi.', en: 'We live there.', words: ['daer', 'bo', 'vi'], minLevel: 14 },
  ];
  it('only uses sentences the learner can read', () => {
    for (let i = 0; i < 20; i++) {
      const s = pickSentence(sentences, { doneLevel: 15, recent: [] });
      expect(['s1', 's3']).toContain(s?.id);
    }
  });
  it('avoids recently shown sentences', () => {
    const s = pickSentence(sentences, { doneLevel: 15, recent: ['s1'] });
    expect(s?.id).toBe('s3');
  });
});

describe('dayKey', () => {
  it('counts the hours before 04:00 to the previous day', () => {
    expect(dayKey(new Date(2026, 11, 8, 3, 30).getTime())).toBe('2026-12-07');
    expect(dayKey(new Date(2026, 11, 8, 4, 30).getTime())).toBe('2026-12-08');
  });
});
