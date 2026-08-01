# Rooms — ai-gateway

Canal alvo (ADR-NX-006 / Reverb):

`tenant.{tenantId}.conversation.{conversationId}` — stream / status da resposta IA.

## Estado (2026-08-01)

- **HTTP SSE** em produção lab: `POST /api/v1/ai/completions/stream` (eventos `meta|token|done|error`).
- O evento `meta` inclui `room` com o nome canônico acima para clientes futuros.
- **Fan-out Reverb** (broadcast multi-aba / multi-device) ainda **GAP** — não publicar no canal ainda.
