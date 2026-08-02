# ADR-NX-038 — Workflow canvas drag-drop reorder

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-034 entregou canvas SE→ENTÃO **read-only**. Residual: editor visual interativo.

## Decisão

1. HTML5 DnD nos nós do canvas (sem lib gráfica).  
2. Reorder **dentro** da lane `when` ou `then` (não misturar lanes).  
3. Persistência via `PATCH` regra (`when_all` / `then_actions`) já existente.  
4. Helper puro `reorderByIndex` + vitest.

## Consequências

`D-WF-NOCODE` drag-drop **mitigado** no lab. Residual: graph editor free-form / novas arestas visuais.
