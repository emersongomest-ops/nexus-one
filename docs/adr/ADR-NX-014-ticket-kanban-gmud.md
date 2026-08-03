# ADR-NX-014 — Ticket kanban and GMUD status

## Status

**Superseded (parcial) por [ADR-NX-043](ADR-NX-043-gmud-entity-kanban-boards.md)** — 2026-08-03.

Aceito historicamente — 2026-08-02. Status ticket `gmud` e kanban-por-status ficam só para **back-compat**.

## Contexto

Epic C2: board operacional além da lista. GMUD (mudança) precisa coluna/status distinto de open/closed/SLA.

## Decisão

1. Novo status `gmud` no domínio TI (além de `open`, `sla_breached`, `closed`).  
2. UI: nav separada **Tickets** (lista) | **Kanban** (board) | **GMUD** (fila compacta + board com coluna GMUD em destaque); detalhe abre em drawer.  
3. Mover card = `PATCH /tickets/:id` `{ status }` (sem DnD lib).  
4. Evaluate 1ª resposta continua só em `open` (ADR-NX-013).  
5. Dashboard inclui contagem `gmud`.

## Consequências

- Equipe/área = C3.  
- `D-ROAD-C` avança; kanban residual fino (drag nativo) opcional depois.
- **2026-08-03:** GMUD vira entidade própria; kanban de trabalho = boards/cards (ADR-NX-043).
