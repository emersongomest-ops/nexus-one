/** Shared TK / KB / GM number allocator (ADR-NX-043). Format: `{PREFIX}-{YYYY}-{NNNN}`. */

export type SequencePrefix = 'TK' | 'KB' | 'GM';

export const SEQUENCE_PREFIXES = ['TK', 'KB', 'GM'] as const;

export function utcYear(now: Date = new Date()): number {
  return now.getUTCFullYear();
}

export function formatEntityNumber(
  prefix: SequencePrefix,
  year: number,
  seq: number,
): string {
  if (!Number.isInteger(year) || year < 1970 || year > 9999) {
    throw new Error(`Invalid year for entity number: ${year}`);
  }
  if (!Number.isInteger(seq) || seq < 1) {
    throw new Error(`Invalid sequence for entity number: ${seq}`);
  }
  return `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
}

/** Regex for persisted entity numbers (NNNN grows beyond 4 digits if needed). */
export const ENTITY_NUMBER_RE = /^(TK|KB|GM)-\d{4}-\d{4,}$/;

export function isValidEntityNumber(value: string, prefix?: SequencePrefix): boolean {
  if (!ENTITY_NUMBER_RE.test(value)) return false;
  if (prefix && !value.startsWith(`${prefix}-`)) return false;
  return true;
}
