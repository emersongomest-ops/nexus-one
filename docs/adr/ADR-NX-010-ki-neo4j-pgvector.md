# ADR-NX-010 — KI stack C: Neo4j (grafo) + pgvector (vetor)

## Status

Aceito — 2026-08-01

## Contexto

O agente KI (ADR-NX-009) depende de **ranking híbrido** (lexical + semântico + grafo) para citations honestas (RN-KI). Stub in-memory / fail-open silencioso faz o lab “parecer” completo, mas **reinício ou ausência de Neo4j/vetor quebra a RN**. Decisão do produto: isso é **bloqueante**.

## Decisão

1. **Stack C:** Neo4j Bolt = grafo de relacionamentos (fonte de verdade do boost); **Postgres + pgvector** = armazenamento e ANN dos embeddings.  
2. **`KI_STRICT_STACK=1`:** exige `NEO4J_URI` + `DATABASE_URL` postgres; boot falha se ausentes; publish/retrieve **fail-closed** se Neo4j/pgvector indisponíveis (sem degradar para stub sem sinalizar).  
3. **Lab default (`KI_STRICT_STACK` off):** memory + stub ainda permitidos para unit tests sem Docker.  
4. **Dimensão vetorial fixa** `KI_VECTOR_DIMS` (default 64) — OpenRouter embeddings pedem `dimensions` alinhado ao pgvector.  
5. Compose profile `ki`: Postgres pgvector + Neo4j.

## Consequências

- Ops lab de aceite RN: `docker compose --profile ki up -d` + env strict.  
  Host PG do profile `ki`: **`localhost:5440`** (não `:5433` — reservado a TI no `compose.platform`).  
- Smoke: `KI_SMOKE=1 npm run test:smoke` em `services/knowledge-intelligence` (publish→close→reopen→retrieve).  
- `D-KI-01` **mitigado** 2026-08-01 após smoke verde.  
- Memory/stub não contam como pronto de produto.
