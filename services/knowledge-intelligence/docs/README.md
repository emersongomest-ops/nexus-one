# Docs — knowledge-intelligence

**Agente de conhecimento** (ADR-NX-009), não CRUD.

- `POST /api/v1/knowledge/retrieve` — ranked citations (hybrid stub)
- `POST /api/v1/knowledge/publish` (alias `documents`) — ingestão: version + chunk + index
- `GET /search` — compat lexical (deprecated)

Pipeline alvo: chunk → embed → Neo4j → context builder. Lab: hybrid stub (lexical + Jaccard).

Rooms: status de indexação em ops (roadmap).
