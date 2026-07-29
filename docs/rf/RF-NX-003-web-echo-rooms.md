# RF-NX-003 — Web Next consome API e rooms

| Campo | Valor |
|-------|-------|
| ID | RF-NX-003 |
| Status | parcial |

## Objetivo

App Next.js (App Router) com client Echo para rooms; sem RN no front.

## Aceite

- [x] `services/web` Next + `src/lib/echo.ts`
- [x] `.env.example` sem keys preenchidas
- [x] Echo auth via Bearer Sanctum (`/api/broadcasting/auth`)
- [x] UI login (email/senha) + tenant resolvido via membership (`default_tenant_id`)
- [x] Join presence `tenant.{id}` (requer `NEXT_PUBLIC_REVERB_KEY`)
- [x] Transições suaves (RNF-NX-003)
- [ ] Seletor de tenant quando user tem múltiplas memberships
- [ ] Playwright E2E browser (MCP browser indisponível nesta máquina)
