# ADR-NX-034 — Workflow SQLite + visual canvas (lab)

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-031 deixou regras em memória e UI só formulário; residual era
persistência SQLite + canvas visual.

## Decisão

1. `RuleStore` em **SQLite** (`DATABASE_PATH`, default `./data/workflow-engine.sqlite`;
   `:memory:` em testes). Seed por tenant na 1ª leitura.  
2. UI: **canvas read-only** SE → ENTÃO da regra selecionada (nós + seta).  
3. Drag-drop / graph editor interativo = residual → **ADR-NX-038**.

## Consequências

`D-WF-NOCODE` residual (SQLite + canvas) **mitigado**. Editor visual interativo depois.
