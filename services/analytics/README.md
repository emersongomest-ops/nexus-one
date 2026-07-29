# Analytics

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-AN` |
| Stack | **Node (TypeScript)** · Fastify · SQLite (projeção meta) |
| Porta | `8008` |
| Auth | **SSO** — mesmo Bearer do Core (sem login próprio) |

## API

| Método | Path |
|--------|------|
| GET | `/health` `/up` `/metrics` |
| GET | `/api/v1/analytics/overview?period=7\|30\|90` |

`live.open_tickets` / `live.has_subscription` vêm via HTTP opcional de TI/Billing (`TICKET_INTELLIGENCE_URL`, `BILLING_URL`) — **nunca** SQL do Core.

```bash
npm install && npm test && npm run dev
```

Docs: `docs/` · `../../docs/domains/ANALYTICS.md` · `../../docs/engineering/SSO_SINGLE_LOGIN.md`
