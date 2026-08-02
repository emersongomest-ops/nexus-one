# ADR-NX-015 — Ticket team and area

## Status

Aceito — 2026-08-02

## Contexto

Epic C3: roteamento operacional por equipe/área (além de assignee user id).

## Decisão

1. Colunas `tickets.team` e `tickets.area` (TEXT nullable, max 64).  
2. Create/PATCH aceitam `team` / `area` (string trim; vazio → null).  
3. UI: filtros + campos no detalhe; kanban/lista mostram meta.  
4. Sem catálogo rígido neste slice (lab free-text); taxonomia fechada = fatia futura.

## Consequências

- `D-ROAD-C` pago (C1–C3).  
- Sync com membership/ABAC de “área” = residual.
