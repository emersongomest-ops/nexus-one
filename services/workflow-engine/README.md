# Workflow Engine

| Campo | Valor |
|-------|-------|
| Domínio | `DOM-WF` |
| Stack | **Node (TS)** · Fastify |
| Porta | `8006` |
| Status | **Runtime** em `compose.platform.yaml` (`workflow-engine`) |

SE/ENTÃO auditável (store in-memory no lab).

## Endpoints

| Método | Path | Auth |
|--------|------|------|
| GET | `/health` | público |
| GET | `/api/v1/workflows/rules` | Bearer + tenant |
| POST | `/api/v1/workflows/executions` | Bearer + tenant |
| GET | `/api/v1/workflows/executions/:id` | Bearer + tenant |
