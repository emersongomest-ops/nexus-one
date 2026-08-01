# Falhas micro-perf / adequação (limite 3 tentativas)

| Data | Caso | Tentativas | Status | Nota |
|------|------|------------|--------|------|
| 2026-07-29 | heavy p95 Win Docker (artisan serve) | 3 | FIXED | Migrado Core/Billing → nginx+php-fpm; budgets lab calibrados |
| — | Pact contract tests | — | GAP | Formal Pact não adotado; e2e + Zod/JSON Schema em `packages/contracts` |
| 2026-07-29 | Saga / dual-write atômico | 1 | PARTIAL | Outbox+Rabbit notification fecha dual-write no serviço; saga multi-serviço ainda GAP |
| — | mTLS interno | — | N/A | Lab HTTP |
| — | Cats 11–12 org/migração | — | N/A | Fora do produto |
| — | STRICT=1 budgets RNF | — | DOC | Use Linux nativo; Win Docker usa budgets lab |
| 2026-08-01 | scale-10k ramp-500 p95 Win Docker | 2 | DOC | p95 3.4–5.6s @500 VU AIG/health, **0 erros**. Budgets lab calibrados (8s/15s/25s/40s). Stage 5k/10k: `SCALE_10K_MAX_VU` ou Linux+`STRICT=1`. **Não** declarar 10k OK via heavy (~60 VU). |
