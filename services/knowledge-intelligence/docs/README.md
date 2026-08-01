# Docs — knowledge-intelligence

**Agente de conhecimento** (ADR-NX-009), não CRUD.

- `POST /api/v1/knowledge/retrieve` — ranked citations
- `POST /api/v1/knowledge/context` — retrieve + `context_pack` (AIG/Web)
- `POST /api/v1/knowledge/publish` (alias `documents`) — version + chunk + embed + graph
- `GET /search` — compat lexical (deprecated)

**Grafo:** `NEO4J_URI` → Bolt (`neo4j-driver`); senão memory stub.  
Compose opcional: `docker compose --profile neo4j up -d neo4j` → `NEO4J_URI=bolt://localhost:7687`.

Rooms: status de indexação em ops (roadmap).
