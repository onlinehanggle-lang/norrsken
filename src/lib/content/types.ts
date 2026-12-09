// Shapes of the generated content in public/content (built from content-src by scripts/build-content.mjs).

import type { Mode, Pos } from '../types';
import type { PatternSentence } from '../srs/grammar';

export type { PatternSentence };

export interface Word {
  id: string;
  rank: number;
  lemma: string;
  /** Nouns with article ("en hund"), verbs as infinitive, others as the lemma. */
  display: string;
  pos: Pos;
  gender: 'en' | 'ett' | null;
  /** English senses separated by "; ", most common first. */
  en: string;
  de: string;
  cefr?: string;
  register: 'neutral' | 'colloquial' | 'vulgar' | 'formal';
  /** Share of spoken Swedish (subtitle tokens) this word covers, 0–1. */
  share?: number;
  // ---- details, filled in batch by batch ----
  /** noun: sgDef, pl, plDef · verb: pres, pret, sup, imp · adj: neu, pl, comp, sup */
  forms?: Record<string, string>;
  cls?: string;
  ipa?: string;
  accent?: 1 | 2;
  /** Pronunciation hint in plain words. */
  pron?: string;
  cognate?: { kind: 'true' | 'partial' | 'false' | 'none'; en?: string; de?: string; note?: string };
  example?: { sv: string; en: string };
  mnemonic?: { kind: 'cognate' | 'soundalike' | 'story'; keyword?: string; text: string };
  /** Drawing file name inside /art/. */
  art?: string;
  /** Level id where the word is introduced. */
  level?: string;
  /** Extra accepted Swedish answers for production. */
  accept?: string[];
  /** English production prompt when `en` would be ambiguous. */
  promptEn?: string;
}

export type LevelKind = 'pron' | 'grammar' | 'vocab';

export interface LevelMeta {
  id: string;
  n: number;
  kind: LevelKind;
  /** P1…P6 or G01…G68 for authored lessons. */
  ref?: string;
  title: string;
  subtitle?: string;
  /** 0 = pronunciation, 1–4 = grammar stages. */
  stage: number;
  /** Word ids introduced here. */
  words: string[];
  /** Content is written (false = arrives in a later batch). */
  ready: boolean;
  file?: string;
}

export interface Catalog {
  version: string;
  builtAt: string;
  levels: LevelMeta[];
  stages: { n: number; title: string; cefr: string }[];
  /** Drawing symbol library file name in /content/. */
  artLib?: string;
  wordCount: number;
}

export interface ExampleSv {
  sv: string;
  en: string;
  de?: string;
}

/** Teaching cards. `big` is the card's one-line rule, shown large and bold above the examples. */
export type TeachStep =
  | { k: 'text'; title?: string; big?: string; md?: string }
  | { k: 'rule'; title?: string; big?: string; md?: string }
  | {
      k: 'compare';
      title?: string;
      big?: string;
      md?: string;
      rows: { sv: string; de?: string; en?: string; note?: string }[];
    }
  | { k: 'table'; title?: string; big?: string; md?: string; head: string[]; rows: string[][] }
  | { k: 'examples'; title?: string; big?: string; md?: string; items: ExampleSv[] }
  | {
      k: 'sound';
      title: string;
      /** The spelling(s) being taught, e.g. "sj · skj · stj". */
      letters: string;
      ipa?: string;
      big?: string;
      md?: string;
      de?: string;
      en?: string;
      /** Swedish example words (plain text). */
      examples: { sv: string; en: string }[];
    }
  | { k: 'word'; id: string }
  | { k: 'practice'; title?: string; items: ExerciseItem[] };

export interface ExerciseItem {
  id: string;
  mode: Mode;
  kind: 'word' | 'sentence' | 'sound';
  /** English cue for production (type / speak). */
  promptEn?: string;
  /** Swedish shown (read, speak aloud, transform cue). */
  promptSv?: string;
  /** Extra instruction, e.g. "Past tense". */
  cue?: string;
  /** Accepted Swedish answers; the first is shown as the answer. */
  sv: string[];
  en?: string;
  de?: string;
  /** Explanation shown after answering. */
  note?: string;
  focus?: string[];
  wordId?: string;
  patternId?: string;
  soundId?: string;
  /** Speak mode: read the Swedish aloud instead of translating. */
  speakAloud?: boolean;
  /** Drawing shown as a hint. */
  art?: string;
}

export interface Pattern {
  id: string;
  title: string;
  md?: string;
  sentences: PatternSentence[];
}

export interface SoundCardDef {
  id: string;
  title: string;
  /** Swedish words to read aloud. */
  words: string[];
  hint?: string;
}

export interface LevelContent {
  id: string;
  kind: LevelKind;
  title: string;
  subtitle?: string;
  intro?: string;
  teach: TeachStep[];
  /** Authored practice (grammar/pron); vocab practice is generated from word data. */
  practice: ExerciseItem[];
  patterns?: Pattern[];
  sounds?: SoundCardDef[];
}
