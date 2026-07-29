# ADR-NX-004 — Core monólito modular + serviços por capacidade

## Status

Aceito — 2026-07-28

## Contexto

Precisamos de coerência inicial e caminho de extração sem big-bang.

## Decisão

Core Platform = monólito modular. CX, Ticket Intelligence, Knowledge, AI Gateway, Analytics = microsserviços (ou módulos isolados até split comprovado). Workflow/Billing com fronteira de produto.

## Consequências

Contratos em `docs/api/`; **sem DB compartilhado escondido** entre serviços; `correlation_id` cross-service.  
Runtime e persistência por serviço: **ADR-NX-008**. Observabilidade: **RNF-NX-005**.
