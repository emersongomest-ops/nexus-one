# ADR-NX-027 — AI conversation Reverb fan-out

## Status

Aceito — 2026-08-02

## Contexto

`POST /completions/stream` entrega SSE ao cliente iniciador (`D-AIG-03` parcial). Multi-aba / multi-device precisa do canal ADR-NX-006 `tenant.{tenantId}.conversation.{conversationId}`.

## Decisão

1. Manter SSE como path primário do cliente iniciador.  
2. AIG publica fases `meta|token|done|error` no Core via bridge interno (mesmo padrão SLA TI): `POST /api/v1/internal/ai/conversation-stream`.  
3. Core emite `ConversationAiStream` (`ShouldBroadcastNow`) em PresenceChannel da conversation room; evento `conversation.ai`.  
4. Sem `CORE_BROADCAST_URL` + `NEXUS_INTERNAL_TOKEN` → no-op (lab fail-open).  
5. Web: Echo `join` no canal; ignora eventos com o mesmo `stream_id` do SSE local.

## Consequências

- `D-AIG-03` Reverb residual **mitigado** no lab.  
- Volume alto de tokens OpenRouter pode saturar Reverb — batch residual.  
- Authz de canal = membership (channels.php); ownership fina da conversation = residual.
