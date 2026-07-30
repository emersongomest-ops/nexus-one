# Falhas micro-perf / adequação (limite 3 tentativas)

| Data | Caso | Tentativas | Status | Nota |
|------|------|------------|--------|------|
| 2026-07-29 | heavy p95 Win Docker (artisan serve) | 3 | FIXED | Migrado Core/Billing → nginx+php-fpm; budgets lab calibrados |
| — | Pact contract tests | — | GAP | Formal Pact não adotado; e2e + Zod/JSON Schema em `packages/contracts` |
| 2026-07-29 | Saga / dual-write atômico | 1 | PARTIAL | Outbox+Rabbit notification fecha dual-write no serviço; saga multi-serviço ainda GAP |
| — | mTLS interno | — | N/A | Lab HTTP |
| — | Cats 11–12 org/migração | — | N/A | Fora do produto |
| — | STRICT=1 budgets RNF | — | DOC | Use Linux nativo; Win Docker usa budgets lab |
| 2026-07-29 | smoke p95 + introspect (Win Docker) | 2 | FIXED | Budgets smoke healthPhp 1800 / healthNode 700 / chain 4000 sob introspect default |
