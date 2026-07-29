# RF-NX-002 — Core Platform health e observabilidade base

| Campo | Valor |
|-------|-------|
| ID | RF-NX-002 |
| Status | parcial |

## Objetivo

Expor health (`/up`), Telescope em local e broadcasting Reverb com rooms multi-tenant.

## Aceite

- [x] Laravel 13 + PHP ^8.5 + Telescope + Reverb instalados
- [x] Channels stub: tenant / ticket / conversation / ops
- [ ] `docker compose up` + migrate (requer Docker Desktop)
- [ ] Reverb process listening :8080
