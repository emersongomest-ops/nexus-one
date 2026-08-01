import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig AI provider', () => {
  it('falls back to stub when openrouter selected without API key', () => {
    const cfg = loadConfig({
      AI_PROVIDER: 'openrouter',
      OPENROUTER_API_KEY: '',
    });
    expect(cfg.aiProvider).toBe('stub');
    expect(cfg.openRouterApiKey).toBeNull();
  });

  it('uses openrouter when key is present', () => {
    const cfg = loadConfig({
      AI_PROVIDER: 'openrouter',
      OPENROUTER_API_KEY: 'sk-or-test',
      OPENROUTER_MODEL: 'anthropic/claude-3.5-sonnet',
    });
    expect(cfg.aiProvider).toBe('openrouter');
    expect(cfg.openRouterApiKey).toBe('sk-or-test');
    expect(cfg.openRouterModel).toBe('anthropic/claude-3.5-sonnet');
  });

  it('rejects non-allowlisted OPENROUTER_BASE_URL host', () => {
    expect(() =>
      loadConfig({
        AI_PROVIDER: 'stub',
        OPENROUTER_BASE_URL: 'https://evil.example/api/v1',
      }),
    ).toThrow(/allowlisted/);
  });

  it('forces stub when AI_PROVIDER=stub even with key', () => {
    const cfg = loadConfig({
      AI_PROVIDER: 'stub',
      OPENROUTER_API_KEY: 'sk-or-test',
    });
    expect(cfg.aiProvider).toBe('stub');
  });
});
