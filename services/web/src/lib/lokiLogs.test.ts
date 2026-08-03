import { describe, expect, it } from 'vitest';
import {
  buildLokiLogql,
  parseLokiQueryRange,
  resolveLokiBaseUrl,
  sanitizeLokiFilter,
} from './lokiLogs';

describe('lokiLogs (LOG-01)', () => {
  it('rejects non-allowlisted service', () => {
    expect(buildLokiLogql({ service: 'evil' })).toEqual({
      ok: false,
      error: 'SERVICE_NOT_ALLOWLISTED',
    });
  });

  it('builds LogQL with sanitized contains', () => {
    const res = buildLokiLogql({
      service: 'ai-gateway',
      contains: 'error|"drop`me',
    });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.query).toContain('{service="ai-gateway"}');
    expect(res.query).toContain('|= "error drop me"');
    expect(res.query).not.toMatch(/\|=\"/);
  });

  it('allowlists loki hosts only', () => {
    expect(resolveLokiBaseUrl({ OBS_LOKI_URL: 'http://127.0.0.1:3100' }).ok).toBe(
      true,
    );
    expect(
      resolveLokiBaseUrl({ OBS_LOKI_URL: 'http://evil.example:3100' }),
    ).toEqual({ ok: false, error: 'LOKI_HOST_NOT_ALLOWLISTED' });
  });

  it('sanitize strips control and LogQL meta', () => {
    expect(sanitizeLokiFilter('a\nb|c{x}')).toBe('a b c x');
  });

  it('parses query_range streams', () => {
    const lines = parseLokiQueryRange(
      {
        data: {
          result: [
            {
              values: [
                ['1700000000000000000', 'hello'],
                ['1700000001000000000', 'world'],
              ],
            },
          ],
        },
      },
      'core',
      10,
    );
    expect(lines).toHaveLength(2);
    expect(lines[0]?.line).toBe('world');
    expect(lines[0]?.service).toBe('core');
  });
});
