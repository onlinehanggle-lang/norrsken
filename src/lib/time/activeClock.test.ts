import { describe, expect, it } from 'vitest';
import { ActiveClock, type ClockRecord } from './activeClock';

function setup() {
  let t = 0;
  const records: ClockRecord[] = [];
  const clock = new ActiveClock({
    persist: (r) => records.push(r),
    mono: () => t,
    wall: () => 1_700_000_000_000 + t,
    every: () => () => {},
  });
  const at = (sec: number) => {
    t = sec * 1000;
  };
  const total = () => records.reduce((s, r) => s + r.ms, 0) / 1000;
  return { clock, at, total, records };
}

describe('ActiveClock', () => {
  it('counts time between interactions', () => {
    const { clock, at, total } = setup();
    clock.start('question', { kind: 'review' });
    at(10);
    clock.signal();
    at(12);
    expect(clock.end()).toBe(12_000);
    expect(total()).toBe(12);
  });

  it('only credits a short thinking time for a long idle gap', () => {
    const { clock, at, total } = setup();
    clock.start('question', { kind: 'review' });
    at(100); // walked away for 100 s
    clock.signal(); // +8 s grace
    at(105);
    clock.end(); // +5 s
    expect(total()).toBe(13);
  });

  it('stops while the app is hidden', () => {
    const { clock, at, total } = setup();
    clock.start('question', { kind: 'review' });
    at(5);
    clock.signal();
    at(6);
    clock.pause(); // +1
    at(600);
    clock.resume();
    at(610);
    clock.signal(); // +10
    clock.end();
    expect(total()).toBe(16);
  });

  it('caps a single item', () => {
    const { clock, at, total } = setup();
    clock.start('type', { kind: 'review', chars: 4 }); // cap 30 + 6 = 36 s
    for (let s = 10; s <= 100; s += 10) {
      at(s);
      clock.signal();
    }
    clock.end();
    expect(total()).toBe(36);
  });

  it('persists in deltas without double counting', () => {
    const { clock, at, total, records } = setup();
    clock.start('explain', { kind: 'teach', words: 120 });
    at(20);
    clock.signal();
    clock.flush();
    at(30);
    clock.signal();
    clock.flush();
    at(35);
    clock.end();
    expect(records.length).toBe(3);
    expect(total()).toBe(35);
  });

  it('reports pending time for live displays', () => {
    const { clock, at } = setup();
    clock.start('question', { kind: 'review' });
    at(20);
    expect(clock.pendingMs()).toBe(20_000);
    at(200);
    expect(clock.pendingMs()).toBe(8_000);
  });

  it('gives room for extra speaking attempts', () => {
    const { clock, at, total } = setup();
    clock.start('question', { kind: 'review', mode: 'speak' }); // cap 45 s
    clock.extendCap(30_000);
    for (let s = 10; s <= 70; s += 10) {
      at(s);
      clock.signal();
    }
    clock.end();
    expect(total()).toBe(70);
  });
});
