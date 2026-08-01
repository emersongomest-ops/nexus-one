# Docs — knowledge-intelligence

**Agente de conhecimento** (ADR-NX-009), não CRUD.

- `POST /api/v1/knowledge/retrieve` — ranked citations
- `POST /api/v1/knowledge/context` — retrieve + `context_pack` (AIG/Web)
- `POST /api/v1/knowledge/publish` (alias `documents`) — version + chunk + embed + graph
- `GET /search` — compat lexical (deprecated)

**Embed:** `OPENROUTER_API_KEY` (ou `EMBED_API_KEY`) → OpenRouter `/embeddings`; senão stub 64-d (fail-open).  
**Grafo:** `NEO4J_URI` → Bolt; senão memory.  
Compose Neo4j: `docker compose --profile neo4j up -d neo4j`.

Rooms: status de indexação em ops (roadmap).
