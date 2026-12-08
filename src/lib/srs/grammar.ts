// Picks the sentence a grammar card shows: only words and grammar the learner already
// knows, not one of the last few shown, preferring sentences that recycle due/failed words.

export interface PatternSentence {
  id: string;
  /** Swedish answer (variant syntax allowed). */
  sv: string;
  /** English prompt that forces the pattern. */
  en: string;
  /** Extra accepted answers. */
  accept?: string[];
  /** Word ids used, computed by the content build. */
  words: string[];
  /** Highest level number among the sentence's words and grammar, computed by the build. */
  minLevel: number;
  /** Tokens that show the pattern; an error here is graded as Bad. */
  focus?: string[];
}

export interface PickContext {
  /** Highest level number the learner has finished. */
  doneLevel: number;
  /** Sentence ids recently shown for this card, newest last. */
  recent: string[];
  /** Word ids that are due or were recently failed. */
  hotWords?: Set<string>;
  random?: () => number;
}

export function pickSentence(sentences: PatternSentence[], ctx: PickContext): PatternSentence | undefined {
  const usable = sentences.filter((s) => s.minLevel <= ctx.doneLevel);
  if (!usable.length) return undefined;
  const recent = new Set(ctx.recent.slice(-6));
  const fresh = usable.filter((s) => !recent.has(s.id));
  const pool = fresh.length ? fresh : usable;
  const rand = ctx.random ?? Math.random;
  const weights = pool.map((s) => (ctx.hotWords && s.words.some((w) => ctx.hotWords!.has(w)) ? 2 : 1));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}
