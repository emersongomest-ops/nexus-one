# Domínios / Capacidades — índice

Deploy e stack por **regra de negócio** (ADR-NX-004, ADR-NX-008). Front: **Next.js** (`services/web`).

| ID | Capacidade | Deploy | Stack preferida | Persistência | Doc |
|----|------------|--------|-----------------|--------------|-----|
| DOM-CORE | Core Platform | Monólito modular | Laravel 13 | DB próprio | `CORE_PLATFORM.md` |
| DOM-CX | Customer Experience | Microsserviço | Node *ou* Laravel | DB próprio | `CUSTOMER_EXPERIENCE.md` |
| DOM-TI | Ticket Intelligence | Microsserviço | **Node (TS)** | DB próprio | `TICKET_INTELLIGENCE.md` |
| DOM-KI | Knowledge Intelligence | Microsserviço | Node | DB + vector próprio | `KNOWLEDGE_INTELLIGENCE.md` |
| DOM-AIG | AI Gateway | Microsserviço | Node | Redis + store próprio | `../ai/AI_GATEWAY.md` |
| DOM-WF | Workflow Engine | Módulo/serviço | Node *ou* Laravel | DB próprio | `WORKFLOW_ENGINE.md` |
| DOM-BILL | Billing | Microsserviço | Laravel 13 | DB próprio | `BILLING.md` |
| DOM-AN | Analytics | Microsserviço | **Node (TS)** | DB analítico próprio | `ANALYTICS.md` |

**Proibido:** implementar RN de DOM-TI/BILL/AN/CX/KI/AIG dentro de `core-platform` além de anticorpação temporária com ADR + prazo.
