# ADR-NX-029 — DSAR multi-service erasure fan-out

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-023 anonimiza só o Core. Chat (notification) e Conversation State (ai-gateway) guardam PII do titular.

## Decisão

1. Após erase Core, fan-out best-effort para satélites configurados:  
   - `NEXUS_ERASURE_NOTIFICATION_URL` → `POST /api/v1/internal/erasure`  
   - `NEXUS_ERASURE_AI_GATEWAY_URL` → `POST /api/v1/internal/erasure`  
2. Auth: `X-Nexus-Internal-Token` (mesmo `NEXUS_INTERNAL_TOKEN`).  
3. SSRF: allowlist de hosts (`127.0.0.1`, `localhost`, `notification`, `ai-gateway`, `host.docker.internal`).  
4. Falha de satélite **não** reverte Core; resposta inclui `satellites` status.  
5. Escopo lab: chat messages/presence + AI conversations + TI free-text scrub +
   CX contact scrub + KI/billing/analytics/WF confirm (ADR-NX-033).

## Consequências

Fan-out multi-serviço mitigado (ADR-NX-029 + ADR-NX-033). Encrypt amplo residual.
