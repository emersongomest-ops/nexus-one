import { describe, expect, it, vi } from 'vitest';
import { createCoreChatDmFanout, safeChatDmFanout } from '../src/chatFanout.js';

describe('chatFanout ADR-NX-028', () => {
  it('no-ops without Core URL/token', async () => {
    const fetchImpl = vi.fn();
    const fanout = createCoreChatDmFanout({
      coreBroadcastUrl: null,
      internalToken: null,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await fanout({
      tenant_id: 't1',
      correlation_id: 'c1',
      target_user_ids: ['1', '2'],
      message: {
        id: 'm1',
        from_user_id: '1',
        to_user_id: '2',
        body: 'oi',
      },
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('POSTs internal chat/dm bridge', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 202 }));
    const fanout = createCoreChatDmFanout({
      coreBroadcastUrl: 'http://127.0.0.1:8001',
      internalToken: 'lab-token',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await fanout({
      tenant_id: 'ten-demo',
      correlation_id: 'corr',
      target_user_ids: ['10', '20'],
      message: {
        id: 'msg',
        from_user_id: '10',
        to_user_id: '20',
        body: 'olá',
        created_at: 1,
        audience: 'direct',
      },
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toContain('/api/v1/internal/chat/dm');
    const body = JSON.parse(String(init.body)) as {
      target_user_ids: string[];
      message: { body: string };
    };
    expect(body.target_user_ids).toEqual(['10', '20']);
    expect(body.message.body).toBe('olá');
  });

  it('safeChatDmFanout swallows errors', async () => {
    const logger = { error: vi.fn() };
    safeChatDmFanout(
      async () => {
        throw new Error('boom');
      },
      {
        tenant_id: 't',
        correlation_id: 'c',
        target_user_ids: ['1'],
        message: {
          id: 'm',
          from_user_id: '1',
          to_user_id: '2',
          body: 'x',
        },
      },
      logger,
    );
    await new Promise((r) => setTimeout(r, 10));
    expect(logger.error).toHaveBeenCalled();
  });
});
