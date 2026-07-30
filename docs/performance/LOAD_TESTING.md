# Load testing — Nexus One

## Ferramenta

Runner puro Node (`scripts/load/run-load.mjs`) — sem k6 obrigatório. Mede latência (p50/p95/p99), RPS, erros.

## Profiles

| Profile | Uso |
|---------|-----|
| `smoke` | 5s, baixa concorrência — CI rápido |
| `heavy` | 20–30s, alta concorrência — stress lab |
| `auth-chain` | token uma vez + martela `/me` + overview |

## Variáveis

```bash
NEXUS_CORE_URL=http://127.0.0.1:8001
NEXUS_TI_URL=http://127.0.0.1:8003
NEXUS_BILLING_URL=http://127.0.0.1:8007
NEXUS_ANALYTICS_URL=http://127.0.0.1:8008
NEXUS_NOTIFICATION_URL=http://127.0.0.1:8010
NEXUS_DEMO_EMAIL=demo@nexus.local
NEXUS_DEMO_PASSWORD=demo123456
LOAD_PROFILE=heavy   # smoke|heavy|auth-chain
```

## Interpretação

- **429** em `/auth/token` sob rajada = throttle saudável (não conta como 5xx).
- p95 acima do budget → investigar introspect N+1, DB, ou processo local roubando porta.
- Windows: matar `node` local em 8003/8008 antes do teste (conflito com Docker).
