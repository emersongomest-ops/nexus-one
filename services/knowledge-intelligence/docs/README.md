# Docs — knowledge-intelligence

**Agente de conhecimento** (ADR-NX-009), não CRUD.

- `POST /api/v1/knowledge/retrieve` — ranked citations (`hybrid_embed_graph_stub`: lexical + cosine + graph boost)
- `POST /api/v1/knowledge/publish` (alias `documents`) — ingestão: version + chunk + embed + graph edges
- `GET /search` — compat lexical (deprecated)

Pipeline alvo: chunk → embed → Neo4j → context builder.  
Lab: `embedTextStub` + `MemoryRelationshipGraph` (stand-in Neo4j; Bolt real = fatia futura com dep).

Rooms: status de indexação em ops (roadmap).
