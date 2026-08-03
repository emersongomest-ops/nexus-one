import { describe, expect, it } from 'vitest';
import { openPii, sealPii } from '../src/accounts/piiCrypto.js';

describe('CX piiCrypto ADR-NX-037', () => {
  const key = 'test-cx-pii-key-material';

  it('round-trips plaintext', () => {
    const sealed = sealPii('ana@aurora.example', key);
    expect(sealed).toMatch(/^enc:v1:/);
    expect(openPii(sealed, key)).toBe('ana@aurora.example');
  });

  it('leaves null/empty as null', () => {
    expect(sealPii(null, key)).toBeNull();
    expect(sealPii('', key)).toBeNull();
    expect(openPii(null, key)).toBeNull();
  });

  it('passes through legacy plaintext on open', () => {
    expect(openPii('legacy@example.com', key)).toBe('legacy@example.com');
  });

  it('fails closed on wrong key', () => {
    const sealed = sealPii('secret@example.com', key)!;
    expect(() => openPii(sealed, 'other-key')).toThrow();
  });
});
