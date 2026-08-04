import { describe, expect, it } from 'vitest';
import { truncateWordSafe } from '../src/routes.js';

describe('truncateWordSafe (LIVE4-03 — never truncate mid-word)', () => {
  it('returns the original string when under the limit', () => {
    expect(truncateWordSafe('hello world', 50)).toBe('hello world');
  });

  it('cuts at the last whitespace boundary before maxLen', () => {
    const out = truncateWordSafe('hello world from nexus one', 15);
    expect(out).toBe('hello world…');
  });

  it('never leaves a partial word when a boundary exists', () => {
    const input = 'AAAA BBBB CCCC DDDD EEEE';
    const out = truncateWordSafe(input, 12);
    const withoutEllipsis = out.replace(/…$/, '');
    // "AAAA BBBB CC" (12 chars) must back off to the last full word ("AAAA BBBB"),
    // never keeping the partial "CC" fragment of "CCCC".
    expect(withoutEllipsis).toBe('AAAA BBBB');
  });

  it('falls back to a hard cut only when a single token has no whitespace', () => {
    const noSpaces = 'x'.repeat(200);
    const out = truncateWordSafe(noSpaces, 50);
    expect(out.length).toBeLessThanOrEqual(51);
    expect(out.endsWith('…')).toBe(true);
  });
});
