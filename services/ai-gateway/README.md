# AI Gateway

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-AIG` |
| Stack | **Node (TS)** · Fastify |
| Porta | `8005` |
| Status | **Runtime** em `compose.platform.yaml` (`ai-gateway`) |

Único ponto de LLM (ADR-NX-005).

## Provider

| `AI_PROVIDER` | Comportamento |
|---------------|---------------|
| `openrouter` (default) | Usa OpenRouter se `OPENROUTER_API_KEY` estiver setada; **sem chave → stub** automático |
| `stub` | Sempre resposta sintética (testes/lab offline) |

Variáveis: `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` (default `openai/gpt-4o-mini`), `OPENROUTER_BASE_URL`, `OPENROUTER_HTTP_REFERER`, `OPENROUTER_APP_TITLE`.

Coloque a chave em `.env.platform` (compose) ou `services/ai-gateway/.env`. **Nunca** commitar a chave.

## Endpoints

| Método | Path | Auth |
|--------|------|------|
| GET | `/health` | público |
| GET | `/api/v1/ai/prompts` | Bearer + tenant |
| POST | `/api/v1/ai/completions` | Bearer + tenant |

Docs: `docs/` · `../../docs/ai/AI_GATEWAY.md`
