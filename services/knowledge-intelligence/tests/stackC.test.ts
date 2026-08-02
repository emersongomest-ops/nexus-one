import { describe, expect, it } from 'vitest';
import { padOrTrimVector, toVectorLiteral } from '../src/agent/pgvector.js';
import { loadConfig } from '../src/config.js';

describe('pgvector helpers', () => {
  it('toVectorLiteral formats floats', () => {
    expect(toVectorLiteral([1, 0.5])).toBe('[1.00000000,0.50000000]');
  });

  it('padOrTrimVector fixes dims', () => {
    expect(padOrTrimVector([1, 2], 4)).toEqual([1, 2, 0, 0]);
    expect(padOrTrimVector([1, 2, 3, 4], 2)).toEqual([1, 2]);
  });
});

describe('KI_STRICT_STACK config', () => {
  it('lab default does not require neo4j/pg', () => {
    const cfg = loadConfig({ PORT: '8004' });
    expect(cfg.strictStack).toBe(false);
  });

  it('strict=1 enables flag', () => {
    const cfg = loadConfig({
      KI_STRICT_STACK: '1',
      OPENROUTER_BASE_URL: 'https://openrouter.ai/api/v1',
    });
    expect(cfg.strictStack).toBe(true);
    expect(cfg.vectorDims).toBe(64);
  });
});
