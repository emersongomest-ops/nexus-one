/**
 * Core Reverb bridge for chat DM multi-device sync (ADR-NX-028).
 */

export type ChatDmFanoutPayload = {
  tenant_id: string;
  correlation_id: string;
  target_user_ids: string[];
  message: {
    id: string;
    from_user_id: string;
    to_user_id: string;
    body: string;
    created_at?: number;
    batch_id?: string | null;
    audience?: string | null;
  };
};

export type ChatDmFanout = (payload: ChatDmFanoutPayload) => Promise<void>;

export function createCoreChatDmFanout(options: {
  coreBroadcastUrl: string | null;
  internalToken: string | null;
  fetchImpl?: typeof fetch;
}): ChatDmFanout {
  const fetchImpl = options.fetchImpl ?? fetch;
  return async (payload) => {
    if (!options.coreBroadcastUrl || !options.internalToken) {
      return;
    }
    const url = new URL('/api/v1/internal/chat/dm', options.coreBroadcastUrl);
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Nexus-Internal-Token': options.internalToken,
        'X-Correlation-Id': payload.correlation_id,
      },
      body: JSON.stringify({
        tenant_id: payload.tenant_id,
        target_user_ids: payload.target_user_ids,
        correlation_id: payload.correlation_id,
        message: payload.message,
      }),
    });
    if (!res.ok) {
      throw new Error(`Core chat DM broadcast failed (${res.status})`);
    }
  };
}

export function safeChatDmFanout(
  fanout: ChatDmFanout,
  payload: ChatDmFanoutPayload,
  logger?: { error: (obj: unknown, msg?: string) => void },
): void {
  void fanout(payload).catch((err: unknown) => {
    logger?.error({ err, ...payload }, 'chat dm reverb fanout failed');
  });
}
