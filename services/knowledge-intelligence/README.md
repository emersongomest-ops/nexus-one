# Knowledge Intelligence

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-KI` |
| Stack | **Node (TS)** · Fastify |
| Porta | `8004` |
| Status | **Runtime** em `compose.platform.yaml` (`knowledge-intelligence`) |

Index **in-memory** (Neo4j / embeddings **adiados**).

## Endpoints

| Método | Path | Auth |
|--------|------|------|
| GET | `/health` | público |
| POST | `/api/v1/knowledge/documents` | Bearer + tenant |
| GET | `/api/v1/knowledge/search?q=` | Bearer + tenant |

Docs: `docs/` · `../../docs/domains/KNOWLEDGE_INTELLIGENCE.md`
