import { describe, expect, it } from 'vitest';
import { numberWords, expandDigits } from './numbersSv';
import { expandVariants, displayAnswer, stripAnnotations } from './variants';
import { checkSpeech } from './speechMatch';
import { checkTyped } from './typeMatch';
import { normalize } from './normalize';
import { charDiff } from './distance';

describe('numbersSv', () => {
  it('spells numbers with en/ett variants', () => {
    expect(numberWords(7)).toEqual(['sju']);
    expect(numberWords(1)).toEqual(['en', 'ett']);
    expect(numberWords(21)).toEqual(['tjugoen', 'tjugoett']);
    expect(numberWords(100)).toContain('hundra');
    expect(numberWords(100)).toContain('etthundra');
    expect(numberWords(2024)).toContain('tvåtusentjugofyra');
  });
  it('expands digits inside sentences', () => {
    expect(expandDigits('jag är 7 år')).toContain('jag är sju år');
    expect(expandDigits('den 3:e maj')).toContain('den tredje maj');
    expect(expandDigits('klockan 14:30')).toContain('klockan fjorton trettio');
  });
});

describe('variants', () => {
  it('expands optional words and alternatives', () => {
    expect(expandVariants('(att) springa').sort()).toEqual(['att springa', 'springa']);
    expect(expandVariants('jag ser dig|dej').sort()).toEqual(['jag ser dej', 'jag ser dig']);
  });
  it('strips validator annotations', () => {
    expect(stripAnnotations('Var@var.ab bor du?')).toBe('Var bor du?');
    expect(stripAnnotations('Jag [tycker om]@tycka_om dig.')).toBe('Jag tycker om dig.');
    expect(stripAnnotations('Hon heter @name:Anna.')).toBe('Hon heter Anna.');
    expect(stripAnnotations('skol+barn')).toBe('skolbarn');
  });
  it('shows the first alternative for display', () => {
    expect(displayAnswer('jag ser dig|dej')).toBe('jag ser dig');
    expect(displayAnswer('(att) springa')).toBe('att springa');
  });
});

describe('normalize', () => {
  it('strips punctuation and case, keeps å ä ö', () => {
    expect(normalize('  Hej, Åsa!  ')).toBe('hej åsa');
    expect(normalize('e-post')).toBe('epost');
  });
});

describe('checkSpeech', () => {
  it('accepts digits for number words', () => {
    expect(checkSpeech({ accepted: ['sju'], alternatives: ['7'] }).verdict).toBe('right');
  });
  it('tolerates a missing article but flags it', () => {
    const r = checkSpeech({ accepted: ['en katt'], alternatives: ['katt'] });
    expect(r.verdict).toBe('right');
    expect(r.hint).toBe('missingArticle');
  });
  it('flags a swapped article as close', () => {
    const r = checkSpeech({ accepted: ['en katt'], alternatives: ['ett katt'] });
    expect(r.verdict).toBe('close');
    expect(r.hint).toBe('gender');
  });
  it('treats spoken forms as equal', () => {
    expect(checkSpeech({ accepted: ['jag ser dem'], alternatives: ['jag ser dom'] }).verdict).toBe('right');
    expect(checkSpeech({ accepted: ['jag ser dig|dej'], alternatives: ['Jag ser dej.'] }).verdict).toBe('right');
    expect(checkSpeech({ accepted: ['idag äter jag fisk'], alternatives: ['i dag äter jag fisk'] }).verdict).toBe('right');
  });
  it('keeps å/ä/ö strict for single words', () => {
    expect(checkSpeech({ accepted: ['sju'], alternatives: ['sjö'] }).verdict).not.toBe('right');
  });
  it('uses any alternative', () => {
    expect(checkSpeech({ accepted: ['hus'], alternatives: ['hos', 'hus'] }).verdict).toBe('right');
  });
  it('allows small differences in sentences when content words are there', () => {
    // An inflection error in a content word is never "right", but close enough to show as close.
    expect(
      checkSpeech({ accepted: ['jag har en stor hund'], alternatives: ['jag har en stora hund'] }).verdict,
    ).toBe('close');
    expect(checkSpeech({ accepted: ['jag har en stor hund'], alternatives: ['vi går hem nu'] }).verdict).toBe('wrong');
    expect(checkSpeech({ accepted: ['vi bor i en stor stad'], alternatives: ['vi bor i stor stad'] }).verdict).toBe(
      'right',
    );
  });
  it('accepts learner-approved variants', () => {
    expect(checkSpeech({ accepted: ['hej'], alternatives: ['hey'], userVariants: ['hey'] }).verdict).toBe('right');
  });
  it('accepts a single word said twice or in a tiny frame', () => {
    expect(checkSpeech({ accepted: ['där'], alternatives: ['där där'] }).verdict).toBe('right');
    expect(checkSpeech({ accepted: ['där'], alternatives: ['ja där'] }).verdict).toBe('right');
    expect(checkSpeech({ accepted: ['en katt'], alternatives: ['en katt en katt'] })).toMatchObject({ verdict: 'right', hint: undefined });
    expect(checkSpeech({ accepted: ['en katt'], alternatives: ['katt katt'] })).toMatchObject({ verdict: 'right', hint: 'missingArticle' });
    // …but not a long sentence that merely contains it, and not another word said twice
    expect(checkSpeech({ accepted: ['där'], alternatives: ['vi bor inte där nu'] }).verdict).not.toBe('right');
    expect(checkSpeech({ accepted: ['där'], alternatives: ['dör dör'] }).verdict).not.toBe('right');
  });
});

describe('checkTyped', () => {
  const known = new Set(['katten', 'flickan', 'hus', 'hur']);
  const isKnownForm = (t: string) => known.has(t);
  it('grades exact answers right', () => {
    expect(checkTyped({ accepted: ['en katt'], input: 'En katt' }).verdict).toBe('right');
    expect(checkTyped({ accepted: ['(att) springa'], input: 'springa' }).verdict).toBe('right');
  });
  it('marks a missing article or wrong gender as almost', () => {
    expect(checkTyped({ accepted: ['en katt'], input: 'katt' })).toMatchObject({ verdict: 'almost', reason: 'article' });
    expect(checkTyped({ accepted: ['en katt'], input: 'ett katt' })).toMatchObject({ verdict: 'almost', reason: 'gender' });
  });
  it('marks missing å/ä/ö as almost', () => {
    expect(checkTyped({ accepted: ['en båt'], input: 'en bat' })).toMatchObject({ verdict: 'almost', reason: 'diacritics' });
  });
  it('rejects a different real form', () => {
    expect(checkTyped({ accepted: ['flicka'], input: 'flickan', isKnownForm })).toMatchObject({
      verdict: 'wrong',
      reason: 'otherForm',
    });
  });
  it('accepts small typos as almost', () => {
    expect(checkTyped({ accepted: ['restaurang'], input: 'restaurnag' })).toMatchObject({ verdict: 'almost', reason: 'typo' });
    expect(checkTyped({ accepted: ['hus'], input: 'hur', isKnownForm }).verdict).toBe('wrong');
  });
  describe('in sentences', () => {
    const sentenceForms = new Set(['det', 'den', 'är', 'stor', 'vilken', 'vilket', 'land', 'pappa', 'pappan', 'inte', 'här', 'jag', 'har', 'en', 'ett', 'hus']);
    const isForm = (t: string) => sentenceForms.has(t);
    it('rejects a one-letter swap to another real word', () => {
      expect(checkTyped({ accepted: ['Den är stor.'], input: 'Det är stor', isKnownForm: isForm })).toMatchObject({
        verdict: 'wrong',
        reason: 'otherForm',
      });
      expect(checkTyped({ accepted: ['Vilket land?'], input: 'vilken land', isKnownForm: isForm })).toMatchObject({
        verdict: 'wrong',
        reason: 'otherForm',
      });
      expect(
        checkTyped({ accepted: ['Pappan är inte här.'], input: 'Pappa är inte här', isKnownForm: isForm }),
      ).toMatchObject({ verdict: 'wrong', reason: 'otherForm' });
    });
    it('still treats a typo that makes no real word as almost', () => {
      expect(
        checkTyped({ accepted: ['Pappan är inte här.'], input: 'Pappan är inte hær', isKnownForm: isForm }),
      ).toMatchObject({ verdict: 'almost', reason: 'typo' });
      expect(
        checkTyped({ accepted: ['Pappan är inte här.'], input: 'Papan är inte här', isKnownForm: isForm }),
      ).toMatchObject({ verdict: 'almost', reason: 'typo' });
    });
    it('treats only en/ett swapped as a gender slip', () => {
      expect(checkTyped({ accepted: ['Jag har ett hus.'], input: 'Jag har en hus', isKnownForm: isForm })).toMatchObject({
        verdict: 'almost',
        reason: 'gender',
      });
    });
    it('keeps word order mistakes as order', () => {
      expect(
        checkTyped({ accepted: ['Är det stor?'], input: 'Det är stor', isKnownForm: isForm }),
      ).toMatchObject({ verdict: 'wrong', reason: 'order' });
    });
  });
  it('flags word order', () => {
    expect(checkTyped({ accepted: ['idag äter jag fisk'], input: 'idag jag äter fisk' })).toMatchObject({
      verdict: 'wrong',
      reason: 'order',
    });
  });
  it('builds a diff', () => {
    expect(charDiff('bat', 'båt')).toEqual([
      { t: 'same', s: 'b' },
      { t: 'extra', s: 'a' },
      { t: 'missing', s: 'å' },
      { t: 'same', s: 't' },
    ]);
  });
});
