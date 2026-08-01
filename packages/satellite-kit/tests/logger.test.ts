import { describe, expect, it } from 'vitest';
import { createLogger } from '../src/logger.js';

describe('createLogger contract', () => {
  it('fails contract if service base missing runtime or service', () => {
    const logger = createLogger('ai-gateway', 'silent');
    const bindings = logger.bindings();
    expect(bindings.service).toBe('ai-gateway');
    expect(bindings.runtime).toBe('node');
  });
});
