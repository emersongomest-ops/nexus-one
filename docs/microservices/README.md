# Problemas comuns de microsserviços — ponte para testes

Ver matriz operacional: [`../performance/MICRO_PERF_MATRIX.md`](../performance/MICRO_PERF_MATRIX.md).

| Tema | Onde vive |
|------|-----------|
| Carga / p95 | `scripts/load/run-load.mjs` + `bash scripts/micro-perf-suite.sh` |
| Adequação e2e | `services/web/e2e/performance/micro-adequacy.spec.ts` |
| Circuit + cache introspect | `*/http/resilience/introspectGate.ts` |
| Idempotência enqueue | `services/notification` |
| Segurança | `docs/security/` |
| Obs | RNF-NX-005 + `scripts/smoke-sso-correlation.sh` |
