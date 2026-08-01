# Docs — knowledge-intelligence

**Agente de conhecimento** (ADR-NX-009), não CRUD.

- `POST /api/v1/knowledge/retrieve` — ranked citations
- `POST /api/v1/knowledge/context` — retrieve + `context_pack` (AIG)
- `POST /api/v1/knowledge/publish` (alias `documents`) — version + chunk + embed + graph
- `GET /search` — compat lexical (deprecated)

Pipeline lab: chunk → embed stub → relationship graph stub → context builder.  
Neo4j Bolt / embed provider = fatia futura (dep).

Rooms: status de indexação em ops (roadmap).
