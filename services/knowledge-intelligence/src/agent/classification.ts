/** Mirrors Core DataClassification (ADR-NX-003 / ADR-NX-021). */
export type DataClassification =
  | 'public'
  | 'internal'
  | 'confidential'
  | 'restricted';

const AI_OK: ReadonlySet<DataClassification> = new Set(['public', 'internal']);

export function parseDataClassification(
  raw: string | undefined | null,
): DataClassification {
  const v = (raw ?? 'internal').toLowerCase();
  if (
    v === 'public' ||
    v === 'internal' ||
    v === 'confidential' ||
    v === 'restricted'
  ) {
    return v;
  }
  return 'internal';
}

export function allowsAiRetrievalByDefault(
  classification: DataClassification,
): boolean {
  return AI_OK.has(classification);
}
