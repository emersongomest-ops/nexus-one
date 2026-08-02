# Rooms — ai-gateway

Canal alvo (ADR-NX-006 / Reverb):

`tenant.{tenantId}.conversation.{conversationId}` — stream / status da resposta IA.

## Estado (2026-08-02)

- **HTTP SSE** (cliente iniciador): `POST /api/v1/ai/completions/stream` (`meta|token|done|error` + `stream_id` / `room`).
- **Fan-out Reverb** (ADR-NX-027): AIG → Core `POST /api/v1/internal/ai/conversation-stream` → evento `conversation.ai` na PresenceChannel.
- Lab: exige `CORE_BROADCAST_URL` + `NEXUS_INTERNAL_TOKEN` no ai-gateway; sem isso = no-op.
- Residual: batch de tokens sob carga OpenRouter; ownership fina da conversation no channel auth.
