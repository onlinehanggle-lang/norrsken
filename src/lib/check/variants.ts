// Expands answer syntax used in content:
//   "(att) springa"   -> ["att springa", "springa"]          optional words in parentheses
//   "jag ser dig|dej" -> ["jag ser dig", "jag ser dej"]      token alternatives with |
//   "i dag|idag"      -> ["i dag", "idag"]  (alternatives may differ in spacing)
// Annotations used by the content validator (Var@var.ab, [tycker om]@tycka_om, skol+barn,
// @name:Anna) are stripped first.

const MAX_VARIANTS = 64;

/** Remove validator annotations so only the plain Swedish remains. */
export function stripAnnotations(s: string): string {
  return s
    .replace(/\[([^\]]+)\]@[\w~.:-]+/g, '$1')
    .replace(/@name:(\S+)/g, '$1')
    .replace(/(\S+)@[\w~.:-]+/g, '$1')
    .replace(/(\p{L})\+(\p{L})/gu, '$1$2');
}

type Segment = { optional: boolean; alts: string[] };

function parse(s: string): Segment[] {
  const segs: Segment[] = [];
  const re = /\(([^)]*)\)|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m[1] !== undefined) {
      segs.push({ optional: true, alts: m[1].split('|').map((x) => x.trim()) });
    } else {
      segs.push({ optional: false, alts: m[2].split('|') });
    }
  }
  return segs;
}

export function expandVariants(answer: string): string[] {
  const segs = parse(stripAnnotations(answer));
  let out: string[] = [''];
  for (const seg of segs) {
    const next: string[] = [];
    const choices = seg.optional ? ['', ...seg.alts] : seg.alts;
    for (const prefix of out) {
      for (const c of choices) {
        next.push(c ? (prefix ? `${prefix} ${c}` : c) : prefix);
        if (next.length >= MAX_VARIANTS) break;
      }
      if (next.length >= MAX_VARIANTS) break;
    }
    out = next;
  }
  return [...new Set(out.map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean))];
}

export function expandAll(answers: string[]): string[] {
  return [...new Set(answers.flatMap(expandVariants))];
}

/** The canonical display form of an answer: first alternative, optional parts kept. */
export function displayAnswer(answer: string): string {
  return stripAnnotations(answer)
    .replace(/\(([^)]*)\)/g, (_, inner: string) => inner.split('|')[0])
    .replace(/(\S+)\|\S+/g, '$1')
    .replace(/\|\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
