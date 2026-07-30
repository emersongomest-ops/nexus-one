# Domínios / Capacidades — índice

Deploy e stack por **regra de negócio** (ADR-NX-004, ADR-NX-008). Front: **Next.js** (`services/web`).

| ID | Capacidade | Deploy | Stack preferida | Persistência | Runtime compose | Doc |
|----|------------|--------|-----------------|--------------|-----------------|-----|
| DOM-CORE | Core Platform | Serviço | Laravel 13 | MySQL próprio | **sim** (`core`) | `CORE_PLATFORM.md` |
| DOM-CX | Customer Experience | Microsserviço | **Node (TS)** | in-memory lab | **sim** (`customer-experience` :8002) | `CUSTOMER_EXPERIENCE.md` |
| DOM-TI | Ticket Intelligence | Microsserviço | **Node (TS)** | Postgres próprio | **sim** | `TICKET_INTELLIGENCE.md` |
| DOM-KI | Knowledge Intelligence | Microsserviço | **Node (TS)** | in-memory (Neo4j adiado) | **sim** (`knowledge-intelligence` :8004) | `KNOWLEDGE_INTELLIGENCE.md` |
| DOM-AIG | AI Gateway | Microsserviço | **Node (TS)** | stub provider | **sim** (`ai-gateway` :8005) | `../ai/AI_GATEWAY.md` |
| DOM-WF | Workflow Engine | Microsserviço | **Node (TS)** | in-memory lab | **sim** (`workflow-engine` :8006) | `WORKFLOW_ENGINE.md` |
| DOM-BILL | Billing | Microsserviço | Laravel 13 | Postgres próprio | **sim** | `BILLING.md` |
| DOM-AN | Analytics | Microsserviço | **Node (TS)** | Postgres próprio | **sim** | `ANALYTICS.md` |
| DOM-NOTIF | Notification | Microsserviço | Node | SQLite outbox + Rabbit | **sim** (`notification`) | `services/notification/README.md` |

Kit compartilhado: `packages/satellite-kit` (auth introspect, headers, metrics).

**Proibido:** implementar RN de DOM-TI/BILL/AN/CX/KI/AIG dentro de `core-platform` além de anticorpação temporária com ADR + prazo.
