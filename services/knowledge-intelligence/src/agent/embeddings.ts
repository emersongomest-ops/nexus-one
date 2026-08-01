/**
 * Deterministic embedding stub for lab (no external API).
 * Hash bag-of-tokens into fixed dims + L2 normalize.
 * Big-O: O(T · D) tokens × dims — D fixed (64).
 */
const DEFAULT_DIMS = 64;

function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 1);
}

export function embedTextStub(text: string, dims = DEFAULT_DIMS): number[] {
  const d = Math.max(8, dims);
  const vec = new Float64Array(d);
  const toks = tokenize(text);
  if (toks.length === 0) {
    vec[0] = 1;
    return Array.from(vec);
  }
  for (const t of toks) {
    const h = fnv1a(t);
    const idx = h % d;
    const sign = h & 1 ? 1 : -1;
    vec[idx] += sign * (1 + ((h >>> 8) % 7) / 7);
  }
  let norm = 0;
  for (let i = 0; i < d; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  const out = new Array<number>(d);
  for (let i = 0; i < d; i++) out[i] = vec[i] / norm;
  return out;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  if (denom === 0) return 0;
  return Math.max(-1, Math.min(1, dot / denom));
}
