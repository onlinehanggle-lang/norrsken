// Edit distances and a character diff for showing typos.

/** Damerau–Levenshtein distance (optimal string alignment). */
export function editDistance(a: string, b: string): number {
  const A = [...a];
  const B = [...b];
  const n = A.length;
  const m = B.length;
  if (!n) return m;
  if (!m) return n;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => {
    const row = new Array<number>(m + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = A[i - 1] === B[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) {
        v = Math.min(v, d[i - 2][j - 2] + 1);
      }
      d[i][j] = v;
    }
  }
  return d[n][m];
}

/** 1 − distance / longer length, in [0, 1]. */
export function similarity(a: string, b: string): number {
  const len = Math.max([...a].length, [...b].length);
  if (!len) return 1;
  return 1 - editDistance(a, b) / len;
}

export type DiffPart = { t: 'same' | 'missing' | 'extra'; s: string };

/**
 * Character diff of `input` against `target` (LCS based).
 * 'missing' = in target but not typed; 'extra' = typed but not in target.
 */
export function charDiff(input: string, target: string): DiffPart[] {
  const a = [...input];
  const b = [...target];
  const n = a.length;
  const m = b.length;
  const L: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    }
  }
  const parts: DiffPart[] = [];
  const push = (t: DiffPart['t'], s: string) => {
    const last = parts[parts.length - 1];
    if (last && last.t === t) last.s += s;
    else parts.push({ t, s });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push('same', a[i]);
      i++;
      j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) {
      push('extra', a[i]);
      i++;
    } else {
      push('missing', b[j]);
      j++;
    }
  }
  while (i < n) push('extra', a[i++]);
  while (j < m) push('missing', b[j++]);
  return parts;
}
