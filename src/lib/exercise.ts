// Types and grading helpers shared by the exercise component and its callers.

import type { Grade, Mode, Verdict } from './types';

export interface ExerciseResult {
  /** Counted as right for lesson scoring (right/almost, or overridden to right). */
  correct: boolean;
  verdict: Verdict;
  reason?: string;
  overridden: boolean;
  answer?: string;
  /** Chosen rating (reviews only). */
  grade?: Grade;
  activeMs: number;
  mode: Mode;
}

/** Suggested rating after an auto-checked answer. */
export function suggestGrade(verdict: Verdict, opts: { fast?: boolean } = {}): Grade | undefined {
  switch (verdict) {
    case 'right':
      return opts.fast ? 4 : 3;
    case 'almost':
    case 'close':
      return 2;
    case 'wrong':
      return 1;
    default:
      return undefined;
  }
}

/** Typed fast enough to suggest "Really good": under 1.5 s + 0.15 s per character. */
export function isFastTyping(ms: number, chars: number): boolean {
  return ms < 1500 + 150 * chars;
}

export const MODE_LABEL: Record<Mode, string> = {
  speak: 'Speak',
  listen: 'Listen',
  read: 'Read',
  type: 'Type',
};
