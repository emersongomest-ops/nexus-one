# Docs — knowledge-intelligence

**Agente de conhecimento** (ADR-NX-009 / ADR-NX-010), não CRUD.

## Stack C (produto / RN)

```bash
docker compose --profile ki up -d
# KI .env:
KI_STRICT_STACK=1
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=changeme
DATABASE_URL=postgres://ki:ki@localhost:5440/knowledge
KI_VECTOR_DIMS=64
```

- **Neo4j:** grafo (boost Cypher — fonte de verdade)  
- **Postgres + pgvector:** ANN dos embeddings (`localhost:5440` no lab; evita colisão com TI `:5433`)  
- Sem strict: memory/stub só para unit tests  

## Smoke (aceite RN)

```bash
docker compose --profile ki up -d neo4j ki-postgres
cd services/knowledge-intelligence
KI_SMOKE=1 npm run test:smoke
```

Lab benchmark (Win, 2026-08-01): publish ~8.4s · restart app ~56ms · retrieve ~1.5s.

## API

- `POST /retrieve` · `POST /context` · `POST /publish`
