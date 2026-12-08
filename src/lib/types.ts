// Shared types used across engines, screens and content.

export type Mode = 'speak' | 'listen' | 'read' | 'type';

/** right/almost/wrong come from auto-checks; 'close' = speech nearly matched; 'self' = self-graded. */
export type Verdict = 'right' | 'almost' | 'close' | 'wrong' | 'self';

/** What a stretch of study time was spent on. */
export type TimeKind = 'teach' | 'practice' | 'review' | 'pron' | 'browse';

/** Which kind of screen the active item is (sets idle limits and caps). */
export type ItemType = 'explain' | 'question' | 'type' | 'reveal';

/** FSRS grades: 1 Again (Bad), 2 Hard (Okay), 3 Good, 4 Easy (Really good). */
export type Grade = 1 | 2 | 3 | 4;

export const GRADE_LABELS: Record<Grade, string> = {
  1: 'Bad',
  2: 'Okay',
  3: 'Good',
  4: 'Really good',
};

export type Pos =
  | 'noun'
  | 'verb'
  | 'adj'
  | 'adv'
  | 'pron'
  | 'det'
  | 'prep'
  | 'conj'
  | 'subj'
  | 'num'
  | 'interj'
  | 'particle'
  | 'phrase';
