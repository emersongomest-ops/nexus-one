# ADR-NX-011 — Platform Super as ABAC attribute

## Status

Aceito — 2026-08-01

## Contexto

ADR-NX-002 exige ABAC. Membership `owner|admin|member|agent` cobre Admin de **ambiente** (tenant), mas não o **Super do sistema** que extrapolá ambientes. Front `canManageTenant` misturava papéis de lab com autorização real (`D-AUTHZ-01`).

## Decisão

1. Manter ABAC (ADR-NX-002). Não adotar RBAC hierárquico como fonte primaria.  
2. Subject attribute `platform.super` → coluna `users.is_platform_super` (boolean, default false).  
3. Subject attribute `platform.diagnostics` → `users.platform_diagnostics` **OU** implícito se `platform.super`.  
4. Subject attribute `tenant.role` / `tenant.membership_status` → membership ativa no `X-Tenant-Id`.  
5. **Acesso a ambiente:** Super **OU** membership ativa; senão 403 (`EnsureTenantMembership`).  
6. **Teto de atribuição de role no tenant:** Admin ≤ `admin`; Owner ≤ `owner`; Super sem teto de membership. Só Super altera `is_platform_super` em outro usuário.  
7. Front só esconde UX; Core/Policies negam.

## Consequências

- `/api/v1/me` expõe `platform_super`, `platform_diagnostics`, `attributes`.  
- Login lista só tenants com membership; Super também recebe **todos** tenants ativos (switcher).  
- `D-AUTHZ-01` mitigado nesta fatia (attributes mínimos; matrix de perfis UI = epic B+).  
- RNs: RN-AUTH-002 … RN-AUTH-005.
