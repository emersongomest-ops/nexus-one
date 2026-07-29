# SSO — um login, muitos serviços

## Regra de produto

Nexus One tem **vários serviços** (engenharia / bounded contexts). Para o usuário e para o `services/web`, é **um sistema**:

1. Login **uma vez** no Core (`/api/v1/auth/token`).
2. Mesmo `Bearer` + `X-Tenant-Id` + `X-Correlation-Id` em **todas** as chamadas (TI :8003, Billing :8007, …).
3. Serviços satélite **não** expõem login/senha; só validam o token (introspect Core `/api/v1/me` ou JWKS futuro).

## Contrato mínimo de introspect

`GET {CORE_URL}/api/v1/me` com:

| Header | Obrigatório |
|--------|-------------|
| `Authorization: Bearer …` | sim |
| `X-Tenant-Id` | sim |
| `X-Correlation-Id` | sim (RNF-NX-005) |

Resposta 200 típica: `user_id`, `tenant_id`, `email`, `name` (+ claims de papel quando existirem).

401/403 do Core → 401/403 no satélite (sem pedir novo login naquele serviço).

## Modo `dev`

`NEXUS_AUTH_MODE=dev` com `X-User-Id` / `X-Tenant-Role` existe **só** para PHPUnit/Vitest e smoke local sem Core no ar. **Produção = introspect.**

## Referências

- ADR-NX-008 §5
- RN-AUTH-001 / RN-CORE-005
- `services/ticket-intelligence` · `services/billing`
