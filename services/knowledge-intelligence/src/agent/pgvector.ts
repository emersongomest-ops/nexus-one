/**
 * Format float[] as pgvector literal: [0.1,0.2,...]
 * Big-O: O(D).
 */
export function toVectorLiteral(values: number[]): string {
  if (values.length === 0) {
    throw new Error('empty_vector');
  }
  return `[${values.map((v) => Number(v).toFixed(8)).join(',')}]`;
}

export function padOrTrimVector(values: number[], dims: number): number[] {
  const d = Math.max(1, dims);
  if (values.length === d) return values;
  if (values.length > d) return values.slice(0, d);
  const out = values.slice();
  while (out.length < d) out.push(0);
  return out;
}
