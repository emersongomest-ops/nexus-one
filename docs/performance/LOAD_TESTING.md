# Load testing — Nexus One

## Ferramenta

Runner puro Node (`scripts/load/run-load.mjs`) — sem k6 obrigatório. Mede latência (p50/p95/p99), RPS, erros.

## Profiles

| Profile | Uso |
|---------|-----|
| `smoke` | 5s, baixa concorrência — CI rápido |
| `heavy` | 20–30s, ~60 VUs — stress lab (não é 10k) |
| `auth-chain` | token uma vez + martela `/me` + overview |
| `scale-10k` | **ramp** 500 → 2k → 5k → 10k VUs em `/health` AIG; para no 1º stage falho |

**Não** declarar “10k OK” com profile `heavy`. Relatório JSON: `docs/performance/scale-10k-last-report.json` (alias) e `docs/performance/scale-ramp-2k-last-report.json` (rótulo honesto). Último lab Win Docker só executou até **2k VUs** — stages 5k/10k skipped.

Lab Win/VPNKit: use `SCALE_10K_MAX_VU=2000` (ou 500) e anote bloqueio em `MICRO_FAILURES.md`. Linux CI: `STRICT=1` sem cap.

## Variáveis

```bash
NEXUS_CORE_URL=http://127.0.0.1:8001
NEXUS_TI_URL=http://127.0.0.1:8003
NEXUS_BILLING_URL=http://127.0.0.1:8007
NEXUS_ANALYTICS_URL=http://127.0.0.1:8008
NEXUS_NOTIFICATION_URL=http://127.0.0.1:8010
NEXUS_AIG_URL=http://127.0.0.1:8005
NEXUS_CX_URL=http://127.0.0.1:8002
NEXUS_KI_URL=http://127.0.0.1:8004
NEXUS_WF_URL=http://127.0.0.1:8006
NEXUS_DEMO_EMAIL=demo@nexus.local
NEXUS_DEMO_PASSWORD=demo123456
LOAD_PROFILE=heavy   # smoke|heavy|auth-chain|scale-10k
SCALE_10K_MAX_VU=2000
STRICT=1             # budgets RNF (Linux)
```

## Targets (health)

core, ti, billing, analytics, notification, **aig, cx, ki, wf**.

## Interpretação

- **429** em `/auth/token` sob rajada = throttle saudável (não conta como 5xx).
- p95 acima do budget → investigar introspect N+1, DB, ou processo local roubando porta.
- Windows: matar `node` local em 8003/8008 antes do teste (conflito com Docker).
- Stage `ramp-10k` falhou no lab → **não** mentir pass; registrar em `MICRO_FAILURES`.
