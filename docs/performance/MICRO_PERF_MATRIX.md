# Matriz — problemas de microsserviços × Nexus One

Runtime: `core` · `ti` · `billing` · `analytics` · `notification` · `web`.

| # | Tema | AUTO | Adequação / GAP / N/A |
|---|------|------|------------------------|
| 1 | Comunicação/rede (latência, timeout, cascade, sync, CB, retry storm, idempotência) | load + adequacy | CB+cache introspect; timeout 2s; Idempotency-Key notification |
| 2 | Consistência/dados (saga, dual-write, joins cross-DB) | DOC smoke | Outbox+Rabbit notification **PARTIAL**; saga multi-serviço **GAP**; DB-per-service OK |
| 3 | Operacional (obs, debug, deploy, orquestração, config) | correlation + `/metrics` | K8s/service mesh **N/A** lab; compose = orquestração |
| 4 | Design/acoplamento (BC, monolito dist., circular) | compose depends_on acíclico | Bounded contexts via ADR-NX-008 |
| 5 | Testes (integ, e2e, contract) | Playwright + load | Pact formal **GAP** |
| 6 | Segurança (superfície, authz prop., mTLS, secrets) | ver `security/VULN_*` | mTLS interno **N/A** lab HTTP |
| 7 | Performance (serde, N+1 cross-svc, cadeia, cache) | load p95 budgets | Cache introspect; budgets RNF-NX-004 |
| 8 | Governança (padrões, versionamento, catálogo) | DOC | Catálogo = `compose` + READMEs |
| 9 | Infra/custos (CI, mesh, poliglota) | DOC | Esperado no portfólio |
| 10 | Resiliência (SPOF, degradação) | CB + 502 introspect | Rabbit = SPOF documentado |
| 11 | Organizacional (Conway) | — | **N/A** |
| 12 | Migração/adoção | — | **N/A** (greenfield modular) |

## Budgets (lab local Docker Desktop Windows)

| Endpoint | Concorrência | p95 alvo | Erros |
|----------|--------------|----------|-------|
| Node `*/health` | 60 × 20s | ≤ 700 ms (Win Docker) | < 2% |
| PHP `*/health` (nginx+php-fpm) | 30 × 20s | ≤ 2000 ms | < 2% |
| `GET /api/v1/me` (Bearer) | 20 × 20s | ≤ 2800 ms | < 3% |
| Cadeia me + analytics | 15 × 15s | ≤ 2000 ms | < 5% |

`STRICT=1` aperta budgets (RNF-NX-004-ish) — use em Linux nativo.  
Runtime PHP: **nginx + php-fpm** (não `artisan serve`).

## Comandos

```bash
cd projects/nexus-one
bash scripts/micro-perf-suite.sh
# só carga:
node scripts/load/run-load.mjs --profile heavy
```

Loop: falha → corrigir → retest ≤3 → `MICRO_FAILURES.md`.
