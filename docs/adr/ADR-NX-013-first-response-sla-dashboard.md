# ADR-NX-013 — First-response SLA and ticket dashboard

## Status

Aceito — 2026-08-02

## Contexto

Epic C1: breach manual (RN-TI-001) existe, mas o relógio de produto é **1ª resposta** (agente ≠ criador). UI precisa de dashboard de contagens (open / awaiting / at risk / breached).

## Decisão

1. `tickets.first_response_at` — setado na 1ª mensagem cujo `author_id !== created_by`.  
2. `sla_due_at` = prazo de 1ª resposta (`SLA_FIRST_RESPONSE_HOURS`, default 4).  
3. Evaluate (lista + dashboard): `open` + sem 1ª resposta + `now > sla_due_at` → `sla_breached` + evento RN-TI-001.  
4. At risk: open, sem 1ª resposta, due ∈ (now, now+`SLA_AT_RISK_MINUTES`] (default 60).  
5. `GET /api/v1/tickets/dashboard` → contagens; UI strip no TicketsPanel.

## Consequências

- Kanban/GMUD/área = C2/C3.  
- `D-ROAD-C` parcialmente pago.
