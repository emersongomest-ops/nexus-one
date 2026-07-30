# Falhas micro-perf / adequação (limite 3 tentativas)

| Data | Caso | Tentativas | Status | Nota |
|------|------|------------|--------|------|
| 2026-07-29 | heavy p95 Win Docker (artisan serve) | 3 | FIXED | Migrado Core/Billing → nginx+php-fpm; budgets lab calibrados |
| — | Pact contract tests | — | GAP | Formal Pact não adotado; e2e + SSO smoke |
| — | Saga / dual-write atômico | — | GAP | Notification/Rabbit skeleton |
| — | mTLS interno | — | N/A | Lab HTTP |
| — | Cats 11–12 org/migração | — | N/A | Fora do produto |
| — | STRICT=1 budgets RNF | — | DOC | Use Linux nativo; Win Docker usa budgets lab |
