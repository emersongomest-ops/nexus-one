# AI Gateway

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-AIG` |
| Stack | **Node (TS)** · Fastify |
| Porta | `8005` |
| Status | **Runtime** em `compose.platform.yaml` (`ai-gateway`) |

Único ponto de LLM (ADR-NX-005). Lab: `AI_PROVIDER=stub` (sem HTTP a providers externos).

## Endpoints

| Método | Path | Auth |
|--------|------|------|
| GET | `/health` | público |
| GET | `/api/v1/ai/prompts` | Bearer + tenant |
| POST | `/api/v1/ai/completions` | Bearer + tenant |

Docs: `docs/` · `../../docs/ai/AI_GATEWAY.md`
