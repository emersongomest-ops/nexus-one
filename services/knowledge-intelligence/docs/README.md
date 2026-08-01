# Docs — knowledge-intelligence

**Agente de conhecimento** (ADR-NX-009), não CRUD.

- `POST /api/v1/knowledge/retrieve` — ranked citations (`hybrid_embed_stub`: lexical + cosine)
- `POST /api/v1/knowledge/publish` (alias `documents`) — ingestão: version + chunk + embed stub + index
- `GET /search` — compat lexical (deprecated)

Pipeline alvo: chunk → embed → Neo4j → context builder. Lab: `embedTextStub` + cosine (Jaccard se sem vetor).

Rooms: status de indexação em ops (roadmap).
