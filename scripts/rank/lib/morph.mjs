// Rule-based Swedish form generator used to map subtitle word forms to lemmas.
//
// Every generated form carries a tier:
//   1 = the lemma itself (base form)
//   2 = a primary inflection (rule-based best guess or from the irregular table)
//   3 = a low-confidence form (alternative paradigm guess, genitive, s-passive,
//       participle). Tier-3 candidates are dropped whenever a tier-1/2
//       candidate exists for the same form (see build.mjs).
// Paradigm choices that rules cannot settle (plural -ar vs -er, verb class 1
// vs 2, doubled consonants) are decided by "evidence": the summed subtitle
// counts of the competing forms.

const VOW = 'aeiouyåäöéè';
const isV = (c) => !!c && VOW.includes(c);
const endsV = (w) => isV(w[w.length - 1]);

export const VERB_PREFIXES = ['tillbaka', 'sönder', 'samman', 'ihjäl', 'undan', 'efter', 'genom', 'förut', 'fram', 'fort', 'före', 'emot', 'inne', 'uppe', 'till', 'över', 'åter', 'upp', 'ned', 'ner', 'med', 'mot', 'bort', 'ihop', 'miss', 'del', 'sam', 'för', 'an', 'av', 'be', 'bi', 'er', 'in', 'om', 'på', 'ut', 'vid', 'um', 'und'];

function add(out, form, tier, tag) {
  if (!form) return;
  const prev = out.get(form);
  if (prev === undefined || tier < prev.tier) out.set(form, { tier, tag });
}

// m and n are written single before another consonant: nummer -> numret, himmel -> himlar
function simplifyDouble(stem) {
  return stem.replace(/(mm|nn)(?=[^aeiouyåäöé]$)/, (m) => m[0]);
}

function pick(alts, ev) {
  let best = 0;
  let bestScore = 0;
  alts.forEach((forms, i) => {
    const s = forms.reduce((a, f) => a + (f ? ev(f) : 0), 0);
    if (s > bestScore) { best = i; bestScore = s; }
  });
  return best;
}

const genitive = (form) => (!form || /[sxz]$/.test(form) ? null : form + 's');

// ---------------------------------------------------------------- nouns
export function nounForms(lemma, gender, ev, irr) {
  const out = new Map();
  add(out, lemma, 1, 'base');
  if (irr && irr.forms) {
    for (const f of irr.forms) add(out, f, 2, 'table');
    for (const f of irr.forms) add(out, genitive(f), 3, 'gen');
    add(out, genitive(lemma), 3, 'gen');
    if (irr.only !== false) return out;
  }
  if (/\s/.test(lemma)) return out;
  const L = lemma;
  const last = L[L.length - 1];
  const dbl = isV(L[L.length - 2]) && (/m$/.test(L) || (/n$/.test(L) && L.length <= 4)) ? L + last : null;
  const sg = []; // definite singular alternatives
  const pl = []; // [indef plural (null = same as lemma), def plural]

  if (gender === 'ett') {
    if (endsV(L)) {
      if (/[ié]$/.test(L)) {
        sg.push(L + 'et');
        pl.push([L + 'er', L + 'erna'], [L + 'n', L + 'na']);
      } else {
        sg.push(L + 't');
        pl.push([L + 'n', L + 'na'], [L + 'r', L + 'rna']);
      }
    } else if (/[^aeiouyåäöé](el|er|en)$/.test(L) && L.length > 4) {
      const sync = simplifyDouble(L.slice(0, -2) + L.slice(-1));
      sg.push(sync + 'et', L + 'et');
      pl.push([null, sync + 'en'], [null, L + 'en']);
    } else if (/(eum|ium)$/.test(L)) {
      const s = L.slice(0, -2);
      sg.push(s + 'et', L + 'et');
      pl.push([s + 'er', s + 'erna'], [null, L + 'en']);
    } else {
      sg.push(L + 'et');
      if (dbl) sg.push(dbl + 'et');
      pl.push([null, L + 'en']);
      if (dbl) pl.push([null, dbl + 'en']);
      pl.push([L + 'er', L + 'erna'], [L + 'en', L + 'ena']);
    }
  } else {
    if (/a$/.test(L)) {
      const s = L.slice(0, -1);
      sg.push(L + 'n');
      pl.push([s + 'or', s + 'orna'], [s + 'er', s + 'erna']);
    } else if (/are$/.test(L)) {
      sg.push(L + 'n');
      pl.push([null, L.slice(0, -1) + 'na']);
    } else if (/(ande|ende)$/.test(L)) {
      sg.push(L + 'n');
      pl.push([null, L + 'na']);
    } else if (/else$/.test(L)) {
      sg.push(L + 'n');
      pl.push([L + 'r', L + 'rna']);
    } else if (/e$/.test(L)) {
      const s = L.slice(0, -1);
      sg.push(L + 'n');
      pl.push([s + 'ar', s + 'arna'], [L + 'r', L + 'rna']);
    } else if (endsV(L)) {
      sg.push(L + 'n');
      pl.push([L + 'r', L + 'rna'], [L + 'ar', L + 'arna'], [L + 'er', L + 'erna']);
    } else if (/(ing|ning|dom|lek|ling)$/.test(L)) {
      sg.push(L + 'en');
      pl.push([L + 'ar', L + 'arna']);
    } else if (/(ion|het|tet|ism|ist|ent|ant|ör|ur|ad|at|ik|log|graf|ess|ens|ans|ell|är|al|it|ol|fon)$/.test(L) && L.length > 3) {
      sg.push(L + 'en');
      pl.push([L + 'er', L + 'erna'], [L + 'ar', L + 'arna']);
    } else if (/or$/.test(L) && L.length > 4) {
      sg.push(L + 'n', L + 'en');
      pl.push([L + 'er', L + 'erna'], [L + 'ar', L + 'arna']);
    } else if (/[^aeiouyåäöé](el|er|en|on)$/.test(L) && L.length > 4) {
      const sync = simplifyDouble(L.slice(0, -2) + L.slice(-1));
      sg.push(L + 'n', L + 'en');
      if (/en$/.test(L)) sg.push(sync + 'en');
      pl.push([sync + 'ar', sync + 'arna'], [sync + 'er', sync + 'erna'], [null, L + 'na'], [L + 'er', L + 'erna']);
    } else {
      sg.push(L + 'en');
      if (dbl) sg.push(dbl + 'en');
      pl.push([L + 'ar', L + 'arna'], [L + 'er', L + 'erna']);
      if (dbl) pl.push([dbl + 'ar', dbl + 'arna'], [dbl + 'er', dbl + 'erna']);
    }
  }
  const sgBest = sg[pick(sg.map((s) => [s]), ev)];
  const plForms = pl.map((a) => [a[0], a[1]].filter((f) => f && !sg.includes(f)));
  const plBest = pick(plForms, ev);
  // no subtitle evidence for any plural: keep the default guess, but only as low-confidence forms
  // (an attested definite plural counts even if another lemma shares it: tanke -> tankarna)
  const raw = ev.raw || ev;
  const plAttested = plForms.some((fs) => fs.some((f) => ev(f) > 0)) || pl.some((a) => a[1] && !sg.includes(a[1]) && raw(a[1]) > 0);
  add(out, sgBest, 2, 'defsg');
  for (const s of sg) if (s !== sgBest) add(out, s, 3, 'alt');
  add(out, genitive(L), 3, 'gen');
  add(out, genitive(sgBest), 3, 'gen');
  pl.forEach((a, i) => {
    const t = i === plBest && plAttested ? 2 : 3;
    add(out, a[0], t, i === plBest ? 'pl' : 'alt');
    add(out, a[1], t, i === plBest ? 'defpl' : 'alt');
    if (i === plBest) { add(out, genitive(a[1]), 3, 'gen'); add(out, genitive(a[0]), 3, 'gen'); }
  });
  return out;
}

// ---------------------------------------------------------------- verbs
function class2(stem) {
  const pres = /r$/.test(stem) ? stem : stem + 'er';
  let past;
  let sup;
  let part;
  if (/t$/.test(stem)) {
    if (isV(stem[stem.length - 2])) { past = stem + 'te'; sup = stem + 't'; part = [stem, stem + 'a']; }
    else { past = stem + 'e'; sup = stem; part = [stem, stem + 'a']; }
  } else if (/[kpsx]$/.test(stem)) {
    past = stem + 'te'; sup = stem + 't'; part = [stem + 't', stem + 'ta'];
  } else if (/d$/.test(stem)) {
    if (isV(stem[stem.length - 2])) { past = stem + 'de'; sup = stem.slice(0, -1) + 'tt'; part = [stem + 'd', stem + 'da']; }
    else { past = stem + 'e'; sup = stem.slice(0, -1) + 't'; part = [stem, stem + 'a']; }
  } else if (/(nn|mm)$/.test(stem)) {
    const s = stem.slice(0, -1);
    past = s + 'de'; sup = s + 't'; part = [s + 'd', s + 'da'];
  } else {
    past = stem + 'de'; sup = stem + 't'; part = [stem + 'd', stem + 'da'];
  }
  return { pres, past, sup, imp: stem, part };
}

function regularParadigm(lemma, ev) {
  if (/a$/.test(lemma)) {
    const stem = lemma.slice(0, -1);
    const c1 = { cls: 1, stem, pres: stem + 'ar', past: stem + 'ade', sup: stem + 'at', imp: lemma, part: [stem + 'ad', stem + 'ade'], presS: lemma + 's' };
    if (/era$/.test(lemma)) return { ...c1, alt: [] };
    const k = class2(stem);
    const c2 = { cls: 2, stem, ...k, presS: (/r$/.test(stem) ? stem : stem) + 's' };
    const best = pick([[c1.pres, c1.past, c1.sup], [c2.pres, c2.past, c2.sup]], ev);
    const chosen = best === 0 ? c1 : c2;
    const other = best === 0 ? c2 : c1;
    return { ...chosen, alt: [other.pres, other.past, other.sup, other.imp].filter((f) => f && f !== lemma) };
  }
  if (endsV(lemma)) {
    return { cls: 3, stem: null, pres: lemma + 'r', past: lemma + 'dde', sup: lemma + 'tt', imp: lemma, part: [lemma + 'dd', lemma + 'dda'], presS: lemma + 's', alt: [] };
  }
  return null;
}

function fromIrregular(lemma, irr, pre) {
  const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []);
  const P = (x) => arr(x).map((y) => pre + y);
  const pres = P(irr.pres);
  const past = P(irr.past);
  const sup = P(irr.sup);
  const full = pre + lemma;
  const stem = /a$/.test(lemma) ? full.slice(0, -1) : null;
  return {
    cls: irr.cls || 4,
    stem,
    pres: pres[0], past: past[0], sup: sup[0],
    more: [...pres.slice(1), ...past.slice(1), ...sup.slice(1), ...P(irr.extra)],
    imp: irr.imp !== undefined ? P(irr.imp)[0] : (stem || full),
    part: P(irr.part),
    presS: irr.presS ? P(irr.presS)[0] : (stem ? stem + 's' : full + 's'),
    alt: [],
  };
}

export function activeParadigm(lemma, ev, verbTable) {
  const irr = verbTable.get(lemma);
  if (irr) return fromIrregular(lemma, irr, '');
  for (const pre of VERB_PREFIXES) {
    if (lemma.startsWith(pre) && lemma.length > pre.length + 1) {
      const rest = lemma.slice(pre.length);
      const base = verbTable.get(rest);
      if (base && !base.noCompound) {
        const p = fromIrregular(rest, base, pre);
        const reg = regularParadigm(lemma, ev);
        if (!reg) return p;
        // compare only past + supine, ignoring forms shared with the imperative/infinitive
        const own = (f) => (f && f !== lemma && f !== reg.imp && f !== p.imp ? ev(f) : 0);
        const sIrr = own(p.past) + own(p.sup);
        const sReg = own(reg.past) + own(reg.sup);
        return sReg > 2 * sIrr ? reg : p;
      }
    }
  }
  return regularParadigm(lemma, ev);
}

export function verbForms(lemma, ev, verbTable) {
  const out = new Map();
  add(out, lemma, 1, 'base');
  if (/\s/.test(lemma)) return out;
  const own = verbTable.get(lemma);

  // deponent verbs (hoppas, minnas, finnas, kännas ...)
  if (/[^s]s$/.test(lemma) && lemma.length > 3 && !(own && !own.deponent)) {
    if (own && own.deponent) {
      for (const k of ['pres', 'past', 'sup', 'extra']) for (const f of [].concat(own[k] || [])) add(out, f, 2, k);
      return out;
    }
    const base = lemma.slice(0, -1);
    const irrBase = verbTable.get(base);
    let pres;
    let past;
    let sup;
    if (irrBase) {
      const p = fromIrregular(base, irrBase, '');
      pres = p.stem ? p.stem + 's' : lemma;
      past = p.past && p.past + 's';
      sup = p.sup && p.sup + 's';
    } else if (/a$/.test(base)) {
      const stem = base.slice(0, -1);
      const k = class2(stem);
      const c1 = [lemma, stem + 'ades', stem + 'ats'];
      const c2 = [stem + 's', k.past + 's', k.sup + 's'];
      const best = pick([[c1[1], c1[2]], [c2[0], c2[1], c2[2]]], ev);
      [pres, past, sup] = best === 0 ? c1 : c2;
      for (const f of best === 0 ? c2 : c1) add(out, f, 3, 'alt');
    } else {
      pres = lemma; past = base + 'ddes'; sup = base + 'tts';
    }
    add(out, pres, 2, 'pres');
    add(out, past, 2, 'past');
    add(out, sup, 2, 'sup');
    return out;
  }

  const act = activeParadigm(lemma, ev, verbTable);
  if (!act) return out;
  add(out, act.pres, 2, 'pres');
  add(out, act.past, 2, 'past');
  add(out, act.sup, 2, 'sup');
  add(out, act.imp, 2, 'imp');
  for (const f of act.more || []) add(out, f, 2, 'table');
  for (const f of act.part || []) add(out, f, 3, 'part');
  for (const f of act.alt || []) add(out, f, 3, 'alt');
  add(out, lemma + 's', 3, 'pass');
  add(out, act.presS, 3, 'pass');
  for (const f of [act.past, act.sup]) if (f && !/s$/.test(f)) add(out, f + 's', 3, 'pass');
  return out;
}

// ---------------------------------------------------------------- adjectives
const INDECLINABLE_ADJ = new Set(['gratis', 'stackars', 'utrikes', 'inrikes', 'invärtes', 'utvärtes', 'gammaldags', 'avsides', 'kul', 'fel', 'slut']);

export function adjNeuter(lemma, irr) {
  if (irr && irr.forms) {
    const t = irr.forms.find((f) => /t$/.test(f) && !/(are|ast|aste)$/.test(f) && f !== lemma);
    if (t) return t;
  }
  const out = adjForms(lemma, () => 0, null);
  for (const [f, v] of out) if (v.tag === 'neut') return f;
  return null;
}

export function adjForms(lemma, ev, irr) {
  const out = new Map();
  add(out, lemma, 1, 'base');
  if (irr && irr.forms) {
    for (const f of irr.forms) add(out, f, 2, 'table');
    if (irr.only !== false) return out;
  }
  if (/\s/.test(lemma)) return out;
  const L = lemma;
  if (/[aeou]$/.test(L) || INDECLINABLE_ADJ.has(L)) return out; // bra, extra, främre, gratis, stackars
  let neut;
  let pl;
  let stemC = L;
  let comp = !/(isk|ad|ande|ende)$/.test(L) && L.length < 10;
  if (endsV(L)) {
    neut = L + 'tt'; pl = L + 'a';
  } else if (/ad$/.test(L) && L.length > 4) {
    neut = L.slice(0, -1) + 't'; pl = L + 'e'; comp = false;
  } else if (/[aeiouyåäö]d$/.test(L)) {
    neut = L.slice(0, -1) + 'tt'; pl = L + 'a';
  } else if (/dd$/.test(L)) {
    add(out, L.slice(0, -2) + 'tt', 3, 'neut');
    pl = L + 'a';
  } else if (/[^aeiouyåäö]d$/.test(L)) {
    neut = L.slice(0, -1) + 't'; pl = L + 'a';
  } else if (/[aeiouyåäö]t$/.test(L) && L.length <= 4) {
    neut = L + 't'; pl = L + 'a';
  } else if (/t$/.test(L)) {
    pl = L + 'a';
  } else if (/nn$/.test(L)) {
    neut = L.slice(0, -1) + 't'; pl = L + 'a';
  } else if (/[^aeiouyåäö]en$/.test(L) && /[aeiouyåäö]/.test(L.slice(0, -2))) {
    const sync = simplifyDouble(L.slice(0, -2) + 'n');
    neut = L.slice(0, -1) + 't'; pl = sync + 'a'; stemC = sync;
  } else if (/[^aeiouyåäö](el|er)$/.test(L) && /[aeiouyåäö]/.test(L.slice(0, -2))) {
    const sync = simplifyDouble(L.slice(0, -2) + L.slice(-1));
    neut = L + 't'; pl = sync + 'a'; stemC = sync;
  } else if ((/[aeiouyåäö]m$/.test(L) && L.length <= 4) || /sam$/.test(L)) {
    neut = L + 't'; pl = L + 'ma'; stemC = L + 'm';
    add(out, L + 'a', 3, 'alt');
  } else {
    neut = L + 't'; pl = L + 'a';
  }
  add(out, neut, 2, 'neut');
  add(out, pl, 2, 'pl');
  if (comp) {
    add(out, stemC + 'are', 2, 'comp');
    add(out, stemC + 'ast', 2, 'sup');
    add(out, stemC + 'aste', 2, 'sup');
  }
  return out;
}

// ---------------------------------------------------------------- dispatcher
// irr: { byKey: Map("lemma|pos" -> {forms, only}), verbs: Map(lemma -> principal parts) }
export function generateForms(item, ev, irr) {
  const { lemma, pos, gender } = item;
  const ir = irr.byKey.get(item.key) || irr.byKey.get(`${lemma}|${pos}`) || null;
  let out;
  if (item.mwe) {
    out = new Map();
  } else if (pos === 'noun') {
    out = nounForms(lemma, gender, ev, ir);
  } else if (pos === 'verb') {
    out = verbForms(lemma, ev, irr.verbs);
    if (ir && ir.forms) for (const f of ir.forms) add(out, f, 2, 'table');
  } else if (pos === 'adj') {
    out = adjForms(lemma, ev, ir);
  } else {
    out = new Map();
    add(out, lemma, 1, 'base');
    if (ir && ir.forms) for (const f of ir.forms) add(out, f, 2, 'table');
  }
  if (ir && ir.drop) for (const f of ir.drop) out.delete(f);
  if (ir && ir.noBase) out.delete(lemma);
  return out;
}
