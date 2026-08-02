import { describe, expect, it, vi } from 'vitest';
import {
  createCoreConversationFanout,
  safeFanout,
} from '../src/reverbFanout.js';

describe('reverbFanout ADR-NX-027', () => {
  it('no-ops without Core URL/token', async () => {
    const fetchImpl = vi.fn();
    const fanout = createCoreConversationFanout({
      coreBroadcastUrl: null,
      internalToken: null,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await fanout({
      tenant_id: 't1',
      conversation_id: 'c1',
      phase: 'meta',
      stream_id: 's1',
      correlation_id: 'corr',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('POSTs internal conversation-stream bridge', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 202 }));
    const fanout = createCoreConversationFanout({
      coreBroadcastUrl: 'http://127.0.0.1:8001',
      internalToken: 'lab-token',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await fanout({
      tenant_id: 'ten-demo',
      conversation_id: 'conv-1',
      phase: 'token',
      stream_id: 'stream-9',
      correlation_id: 'corr-9',
      text: 'oi',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toContain('/api/v1/internal/ai/conversation-stream');
    expect((init.headers as Record<string, string>)['X-Nexus-Internal-Token']).toBe(
      'lab-token',
    );
    const body = JSON.parse(String(init.body)) as Record<string, string>;
    expect(body.phase).toBe('token');
    expect(body.text).toBe('oi');
  });

  it('safeFanout swallows errors', async () => {
    const logger = { error: vi.fn() };
    const fanout = vi.fn(async () => {
      throw new Error('boom');
    });
    safeFanout(
      fanout,
      {
        tenant_id: 't',
        conversation_id: 'c',
        phase: 'error',
        stream_id: 's',
        correlation_id: 'c1',
      },
      logger,
    );
    await new Promise((r) => setTimeout(r, 10));
    expect(logger.error).toHaveBeenCalled();
  });
});
