# ADR-NX-012 — Plan seats and include member

## Status

Aceito — 2026-08-02

## Contexto

Epic B: planos com recursos/limites; usuário é **incluído** no ambiente (não “convidado”). Membership vive no Core; plano vive no Billing (ADR-NX-008).

## Decisão

1. `billing_plans.max_seats` (int) + `billing_plans.features` (JSON) — money continua `price_minor` int (ADR-NX-001).  
2. Core enforce seat limit ao **incluir** membro (`IncludeTenantMemberAction` / store membership): conta memberships **active** no tenant; se `>= max_seats` → 422 `SEAT_LIMIT_EXCEEDED`.  
3. Lab: `NEXUS_MAX_SEATS` (default 10) quando Billing não consultar; testes injetam cota.  
4. UX: copy “Incluir” (não Convidar); API path permanece `POST /memberships`.  
5. Features do plano expostas na API Billing para UI; gate fino de feature flags = fatias seguintes.

## Consequências

- Starter/Pro seed com seats distintos.  
- `D-ROAD-B` parcialmente pago (matrix perfis UI e sync HTTP Core↔Billing residual).
