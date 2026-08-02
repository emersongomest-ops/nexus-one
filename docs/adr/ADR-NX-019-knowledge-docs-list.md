# ADR-NX-019 — Knowledge documents list UI

## Status

Aceito — 2026-08-02

## Contexto

Epic D4: agente KI publica docs, mas UI só ask/ingest — falta lista dos documentos indexados do tenant.

## Decisão

1. `GET /api/v1/knowledge/documents` — lista metadados (sem body) do tenant.  
2. Store: `list(tenantId, limit)` em memory + postgres.  
3. Web: BFF + seção “Documentos indexados” no KnowledgePanel; reload após publish.  
4. Sem delete/edit nesta fatia.

## Consequências

- `D-ROAD-D` mitigado (C1–D4).  
- CRUD completo / taxonomia = residual.
