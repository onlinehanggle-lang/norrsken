// Counts real study time, not screen time.
//
// Time is credited per learning item (an explanation, a question, a revealed answer) and only
// between real interactions. A gap between two interactions counts fully if it is shorter than
// the item's idle limit; a longer gap only earns a small "thinking" credit. Hidden app, locked
// screen or switching apps stops the clock at once. Each item has a cap.
//
// The clock is pure: time sources and persistence are injected, so it is unit-testable.

import type { ItemType, Mode, TimeKind } from '../types';

const SEC = 1000;

export interface ItemMeta {
  kind: TimeKind;
  levelId?: string;
  mode?: Mode;
  /** Words visible on an explanation screen (sets reading time). */
  words?: number;
  /** Length of the expected typed answer. */
  chars?: number;
}

export interface ClockRecord {
  ms: number;
  kind: TimeKind;
  type: ItemType;
  levelId?: string;
  mode?: Mode;
  /** Wall-clock time of the credit, epoch ms. */
  at: number;
  sessionId: string;
}

interface Rule {
  idle: number;
  grace(m: ItemMeta): number;
  cap(m: ItemMeta): number;
}

/** Reading speed for explanation text: 3 words per second (~180 wpm). */
export function readingMs(words = 40): number {
  return (words / 3) * SEC;
}

export const RULES: Record<ItemType, Rule> = {
  explain: {
    idle: 90 * SEC,
    grace: (m) => Math.min(90 * SEC, Math.max(10 * SEC, readingMs(m.words))),
    cap: (m) => Math.min(5 * 60 * SEC, Math.max(45 * SEC, 2 * readingMs(m.words))),
  },
  question: { idle: 40 * SEC, grace: () => 8 * SEC, cap: () => 45 * SEC },
  type: {
    idle: 40 * SEC,
    grace: () => 8 * SEC,
    cap: (m) => Math.min(120 * SEC, 30 * SEC + 1.5 * SEC * (m.chars ?? 10)),
  },
  reveal: { idle: 15 * SEC, grace: () => 5 * SEC, cap: () => 20 * SEC },
};

interface ActiveItem {
  type: ItemType;
  meta: ItemMeta;
  credit: number;
  saved: number;
  extraCap: number;
  /** Monotonic time of the last interaction; null while paused. */
  last: number | null;
}

export interface ClockOptions {
  persist: (rec: ClockRecord) => void;
  /** Monotonic clock (performance.now). */
  mono?: () => number;
  /** Wall clock (Date.now). */
  wall?: () => number;
  /** Interval scheduler for audio heartbeats and periodic saves; pass a no-op in tests. */
  every?: (fn: () => void, ms: number) => () => void;
}

const defaultEvery = (fn: () => void, ms: number) => {
  const id = setInterval(fn, ms);
  return () => clearInterval(id);
};

export class ActiveClock {
  readonly sessionId: string;
  private item: ActiveItem | null = null;
  private paused = false;
  private stopHeartbeat: (() => void) | null = null;
  private stopSaver: () => void;
  private mono: () => number;
  private wall: () => number;
  private every: NonNullable<ClockOptions['every']>;

  constructor(private opts: ClockOptions) {
    this.mono = opts.mono ?? (() => performance.now());
    this.wall = opts.wall ?? (() => Date.now());
    this.every = opts.every ?? defaultEvery;
    this.sessionId = `${this.wall().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    this.stopSaver = this.every(() => this.flush(), 15 * SEC);
  }

  get running(): boolean {
    return !!this.item && !this.paused;
  }

  /** Begin a new item; the previous one (if any) is ended first. */
  start(type: ItemType, meta: ItemMeta): void {
    this.end();
    this.item = { type, meta, credit: 0, saved: 0, extraCap: 0, last: this.paused ? null : this.mono() };
  }

  /** Switch the current item's type (e.g. question → reveal) without losing credit. */
  switchTo(type: ItemType, meta?: Partial<ItemMeta>): void {
    if (!this.item) return;
    const { kind, levelId, mode } = { ...this.item.meta, ...meta };
    this.start(type, { ...this.item.meta, ...meta, kind, levelId, mode });
  }

  /** A real interaction happened (tap, key, scroll, answer…). */
  signal(): void {
    if (!this.item || this.paused) return;
    this.accrue(this.mono());
  }

  /** Give the current item more room, e.g. another speaking attempt. */
  extendCap(ms: number): void {
    if (this.item) this.item.extraCap += ms;
  }

  /** While audio plays or the mic listens, time keeps counting. */
  setAudioActive(on: boolean): void {
    if (on && !this.stopHeartbeat) {
      this.signal();
      this.stopHeartbeat = this.every(() => this.signal(), SEC);
    } else if (!on && this.stopHeartbeat) {
      this.signal();
      this.stopHeartbeat();
      this.stopHeartbeat = null;
    }
  }

  get audioActive(): boolean {
    return !!this.stopHeartbeat;
  }

  pause(): void {
    if (this.paused) return;
    if (this.item) {
      this.accrue(this.mono());
      this.item.last = null;
    }
    this.paused = true;
    this.flush();
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    if (this.item) this.item.last = this.mono();
  }

  /** End the current item; returns its credited milliseconds. */
  end(): number {
    const it = this.item;
    if (!it) return 0;
    if (!this.paused) this.accrue(this.mono());
    this.flush();
    this.item = null;
    return Math.min(it.credit, this.capOf(it));
  }

  /** Credited time not yet persisted, including the current gap (for live displays). */
  pendingMs(): number {
    const it = this.item;
    if (!it) return 0;
    let credit = it.credit;
    if (!this.paused && it.last !== null) credit += this.gapCredit(it, this.mono() - it.last);
    return Math.max(0, Math.min(credit, this.capOf(it)) - it.saved);
  }

  /** Persist credited time accumulated so far (called every 15 s and on pause/end). */
  flush(): void {
    const it = this.item;
    if (!it) return;
    const capped = Math.min(it.credit, this.capOf(it));
    const delta = capped - it.saved;
    if (delta <= 0) return;
    it.saved = capped;
    this.opts.persist({
      ms: delta,
      kind: it.meta.kind,
      type: it.type,
      levelId: it.meta.levelId,
      mode: it.meta.mode,
      at: this.wall(),
      sessionId: this.sessionId,
    });
  }

  dispose(): void {
    this.end();
    this.stopHeartbeat?.();
    this.stopHeartbeat = null;
    this.stopSaver();
  }

  private capOf(it: ActiveItem): number {
    return RULES[it.type].cap(it.meta) + it.extraCap;
  }

  private gapCredit(it: ActiveItem, gap: number): number {
    const rule = RULES[it.type];
    return gap <= rule.idle ? gap : rule.grace(it.meta);
  }

  private accrue(t: number): void {
    const it = this.item;
    if (!it) return;
    if (it.last === null) {
      it.last = t;
      return;
    }
    it.credit += this.gapCredit(it, Math.max(0, t - it.last));
    it.last = t;
  }
}
