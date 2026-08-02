/**
 * Core Reverb bridge for AI conversation rooms (ADR-NX-027).
 * Fail-open when CORE_BROADCAST_URL / NEXUS_INTERNAL_TOKEN missing.
 */

export type ConversationAiPhase = 'meta' | 'token' | 'done' | 'error';

export type ConversationAiFanoutPayload = {
  tenant_id: string;
  conversation_id: string;
  phase: ConversationAiPhase;
  stream_id: string;
  correlation_id: string;
  text?: string;
  answer?: string;
  title?: string;
  message?: string;
  error?: string;
};

export type ConversationReverbFanout = (
  payload: ConversationAiFanoutPayload,
) => Promise<void>;

export function createCoreConversationFanout(options: {
  coreBroadcastUrl: string | null;
  internalToken: string | null;
  fetchImpl?: typeof fetch;
  logger?: { error: (obj: unknown, msg?: string) => void };
}): ConversationReverbFanout {
  const fetchImpl = options.fetchImpl ?? fetch;
  return async (payload) => {
    if (!options.coreBroadcastUrl || !options.internalToken) {
      return;
    }
    const url = new URL(
      '/api/v1/internal/ai/conversation-stream',
      options.coreBroadcastUrl,
    );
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
        conversation_id: payload.conversation_id,
        phase: payload.phase,
        stream_id: payload.stream_id,
        correlation_id: payload.correlation_id,
        text: payload.text,
        answer: payload.answer,
        title: payload.title,
        message: payload.message,
        error: payload.error,
      }),
    });
    if (!res.ok) {
      throw new Error(`Core conversation AI broadcast failed (${res.status})`);
    }
  };
}

/** Fire-and-forget wrapper used by the stream route. */
export function safeFanout(
  fanout: ConversationReverbFanout,
  payload: ConversationAiFanoutPayload,
  logger?: { error: (obj: unknown, msg?: string) => void },
): void {
  void fanout(payload).catch((err: unknown) => {
    logger?.error({ err, ...payload }, 'conversation reverb fanout failed');
  });
}
