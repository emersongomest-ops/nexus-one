# Domínios / Capacidades — índice

Deploy e stack por **regra de negócio** (ADR-NX-004, ADR-NX-008). Front: **Next.js** (`services/web`).

| ID | Capacidade | Deploy | Stack preferida | Persistência | Runtime compose | Doc |
|----|------------|--------|-----------------|--------------|-----------------|-----|
| DOM-CORE | Core Platform | Serviço | Laravel 13 | MySQL próprio | **sim** (`core`) | `CORE_PLATFORM.md` |
| DOM-CX | Customer Experience | Microsserviço | Node *ou* Laravel | DB próprio | **scaffold docs-only** | `CUSTOMER_EXPERIENCE.md` |
| DOM-TI | Ticket Intelligence | Microsserviço | **Node (TS)** | Postgres próprio | **sim** | `TICKET_INTELLIGENCE.md` |
| DOM-KI | Knowledge Intelligence | Microsserviço | Node | DB + vector próprio | **scaffold docs-only** (Neo4j adiado) | `KNOWLEDGE_INTELLIGENCE.md` |
| DOM-AIG | AI Gateway | Microsserviço | Node | Redis + store próprio | **scaffold docs-only** | `../ai/AI_GATEWAY.md` |
| DOM-WF | Workflow Engine | Módulo/serviço | Node *ou* Laravel | DB próprio | **scaffold docs-only** | `WORKFLOW_ENGINE.md` |
| DOM-BILL | Billing | Microsserviço | Laravel 13 | Postgres próprio | **sim** | `BILLING.md` |
| DOM-AN | Analytics | Microsserviço | **Node (TS)** | Postgres próprio | **sim** | `ANALYTICS.md` |
| DOM-NOTIF | Notification | Microsserviço | Node | SQLite outbox + Rabbit | **sim** (`notification`) | `services/notification/README.md` |

**Scaffold docs-only:** pastas `services/{customer-experience,ai-gateway,knowledge-intelligence,workflow-engine}` têm README + `.env.example` **sem** imagem no `compose.platform.yaml` até RF própria. Não são nanoservices vazios em produção.

**Proibido:** implementar RN de DOM-TI/BILL/AN/CX/KI/AIG dentro de `core-platform` além de anticorpação temporária com ADR + prazo.
