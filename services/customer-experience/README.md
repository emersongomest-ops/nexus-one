# Customer Experience

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-CX` |
| Stack | **Node (TS)** · Fastify |
| Porta | `8002` |
| Status | **Runtime** em `compose.platform.yaml` (`customer-experience`) |

## Endpoints

| Método | Path | Auth |
|--------|------|------|
| GET | `/health` | público |
| GET | `/api/v1/cx/journeys` | Bearer + tenant |
| GET | `/api/v1/cx/summary` | Bearer + tenant |

Docs: `docs/` · Domínio: `../../docs/domains/CUSTOMER_EXPERIENCE.md`
