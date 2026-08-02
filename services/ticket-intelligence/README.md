# Ticket Intelligence

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-TI` |
| Stack | **Node (TypeScript)** · Fastify · SQLite (local) / Postgres depois |
| Porta | `8003` |
| Auth | **SSO** — mesmo Bearer do Core; `introspect` em prod; `dev` só teste |

## API

| Método | Path | Notas |
|--------|------|-------|
| GET | `/health` `/up` | RNF-NX-005 |
| GET | `/metrics` | contadores in-process |
| GET | `/api/v1/tickets` | lista do tenant (`X-Tenant-Id`); evaluate 1ª resposta |
| GET | `/api/v1/tickets/dashboard` | contagens open / awaiting / at_risk / breached |
| POST | `/api/v1/tickets` | body `{ subject, team?, area? }` — `sla_due_at` = prazo 1ª resposta |
| POST | `/api/v1/tickets/:id/replies` | 1ª reply agente (`author ≠ creator`) → `first_response_at` |
| PATCH | `/api/v1/tickets/:id` | status `open` \| `gmud` \| `sla_breached` \| `closed` |

Headers: `Authorization: Bearer …`, `X-Tenant-Id`, `X-User-Id` (dev), `X-Correlation-Id`.

## Run

```bash
npm install
npm test
npm run migrate   # cria ./data/tickets.sqlite
npm run dev       # :8003
```

Rooms (ADR-NX-006): `tenant.{id}.ticket.{ticketId}` — broadcast realtime ainda no Core Reverb; evento de domínio emite no serviço + log/métrica.

Docs: `docs/` · `../../docs/domains/TICKET_INTELLIGENCE.md` · ADR-NX-008 · RNF-NX-005
