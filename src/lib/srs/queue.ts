// Builds the order of today's review session.

import type { Mode } from '../types';
import type { StoredCard } from './scheduler';

export type CardKind = 'word' | 'grammar' | 'sound';
/** u = understand (read/listen), p = produce (type/speak), g = grammar pattern, s = sound. */
export type CardDir = 'u' | 'p' | 'g' | 's';

export interface CardRow {
  id: string; // w:<wordId>:u | w:<wordId>:p | g:<patternId> | s:<soundId>
  kind: CardKind;
  dir: CardDir;
  itemId: string;
  levelId: string;
  due: number;
  suspended: 0 | 1;
  leech: 0 | 1;
  fsrs: StoredCard;
  modeIdx: number;
  recent: string[];
  createdAt: number;
  lastReview?: number;
}

export function wordCardId(wordId: string, dir: 'u' | 'p'): string {
  return `w:${wordId}:${dir}`;
}

export const MODES_BY_DIR: Record<CardDir, Mode[]> = {
  u: ['read', 'listen'],
  p: ['type', 'speak'],
  g: ['type', 'speak', 'listen'],
  s: ['speak'],
};

/** The mode a card should be shown in next; falls back when speech or audio is unavailable. */
export function nextMode(card: CardRow, caps: { asr: boolean; tts: boolean }): Mode {
  const modes = MODES_BY_DIR[card.dir];
  for (let i = 0; i < modes.length; i++) {
    const m = modes[(card.modeIdx + i) % modes.length];
    if (m === 'speak' && !caps.asr) continue;
    if (m === 'listen' && !caps.tts) continue;
    return m;
  }
  if (card.dir === 's') return caps.tts ? 'listen' : 'read';
  return card.dir === 'u' ? 'read' : 'type';
}

export interface QueueContext {
  /** Card ids already reviewed today (any rating). */
  reviewedToday: Set<string>;
  /** End of the current learning day. */
  dayEnd: number;
}

/**
 * Due cards in session order:
 *  - only one of a word's two cards per day (the more overdue one),
 *  - (re)learning cards first, then reviews by due date,
 *  - a grammar card after roughly every 3 other cards.
 */
export function orderQueue(cards: CardRow[], ctx: QueueContext): CardRow[] {
  const due = cards.filter((c) => !c.suspended && c.due < ctx.dayEnd);

  const byWord = new Map<string, CardRow[]>();
  const others: CardRow[] = [];
  for (const c of due) {
    if (c.kind === 'word') {
      const list = byWord.get(c.itemId) ?? [];
      list.push(c);
      byWord.set(c.itemId, list);
    } else {
      others.push(c);
    }
  }
  const words: CardRow[] = [];
  for (const [wordId, list] of byWord) {
    const siblingDone = ['u', 'p'].some((d) => ctx.reviewedToday.has(`w:${wordId}:${d}`));
    const pending = list.filter((c) => !ctx.reviewedToday.has(c.id));
    if (!pending.length) continue;
    if (siblingDone) {
      // A sibling was already reviewed today: only continue a card that is mid-learning.
      for (const c of pending) if (c.fsrs.state === 1 || c.fsrs.state === 3) words.push(c);
      continue;
    }
    pending.sort((a, b) => a.due - b.due);
    words.push(pending[0]);
  }

  const learningFirst = (a: CardRow, b: CardRow) => {
    const la = a.fsrs.state === 1 || a.fsrs.state === 3 ? 0 : 1;
    const lb = b.fsrs.state === 1 || b.fsrs.state === 3 ? 0 : 1;
    return la - lb || a.due - b.due;
  };
  const main = [...words, ...others.filter((c) => c.kind === 'sound')].sort(learningFirst);
  const grammar = others.filter((c) => c.kind === 'grammar').sort(learningFirst);

  const out: CardRow[] = [];
  let gi = 0;
  for (let i = 0; i < main.length; i++) {
    out.push(main[i]);
    if ((i + 1) % 3 === 0 && gi < grammar.length) out.push(grammar[gi++]);
  }
  while (gi < grammar.length) out.push(grammar[gi++]);
  return out;
}
