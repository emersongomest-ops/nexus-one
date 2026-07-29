# RF-NX-004 — Tenant membership (user ↔ tenant)

| Campo | Valor |
|-------|-------|
| ID | RF-NX-004 |
| Status | parcial |

## Objetivo

Vínculo autenticado user↔tenant com status/role base; floor para rooms (RN-RT-002) e APIs tenant-scoped (RN-CORE-005). ABAC fino fica no motor de policy (ADR-NX-002).

## Aceite

- [x] Tabela `tenant_memberships` + model/factory
- [x] `TenantMembershipService` + middleware `EnsureTenantMembership`
- [x] Channels presence exigem membership ativa
- [x] `GET /api/v1/me` (auth + membership)
- [x] Testes Feature verdes
- [x] Sanctum token API (`POST /api/v1/auth/token`) + broadcasting auth (`/api/broadcasting/auth`)
- [x] UI web consumindo token + workspace (`/workspace`)
- [x] CRUD/invite memberships (`GET|POST|PATCH|DELETE /api/v1/memberships`) — owner/admin
- [ ] Atributos ABAC por membership (além de role label)
- [ ] Room presence E2E com Reverb key no browser (Playwright)
