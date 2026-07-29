# Billing

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-BILL` |
| Stack | Laravel **13** · PHP **8.5** |
| Porta | `8007` |
| Auth | **SSO** — mesmo Bearer do Core (ADR-NX-008 §5); sem login próprio |

Money = inteiros (ADR-NX-001). Consumo IA/tokens com `request_id` (RN-BILL-002).

## API

| Método | Path |
|--------|------|
| GET | `/up` |
| GET | `/api/v1/billing/plans` |
| GET | `/api/v1/billing/subscription` |
| POST | `/api/v1/billing/subscription` |
| POST | `/api/v1/billing/usage` |

Headers: `Authorization: Bearer <token do Core>`, `X-Tenant-Id`, `X-Correlation-Id`.  
Produção: `NEXUS_AUTH_MODE=introspect` + `CORE_INTROSPECT_URL=…/api/v1/me`.  
Testes: `NEXUS_AUTH_MODE=dev` (+ `X-User-Id`, `X-Tenant-Role`).

```bash
# testes (container PHP 8.5)
docker run --rm --user root --entrypoint /bin/bash \
  -v "$PWD:/var/www/html" -w /var/www/html sail-8.5/app \
  -lc 'php artisan test'
```

Docs: `docs/` · `../../docs/engineering/SSO_SINGLE_LOGIN.md` · ADR-NX-008
