# ADR-NX-031 — Workflow no-code rule builder (lab)

## Status

Aceito — 2026-08-02

## Contexto

`D-WF-NOCODE`: engine só tinha regras seed hardcoded; UI só listava/executava.

## Decisão

1. Regras **tenant-scoped** em store em memória (lab); seed dos IDs legados.  
2. Modelo estruturado: `when_all[]` (AND) + `then_actions[]` com **allowlists** de field/op/action.  
3. Strings `when`/`then` derivadas para display/compat.  
4. APIs: `GET/POST /rules`, `PATCH/DELETE /rules/:id`, `GET /catalog`.  
5. UI: formulário SE/ENTÃO (selects) — canvas visual = residual.

## Consequências

`D-WF-NOCODE` **mitigado** (builder form). Persistência SQLite + canvas RO em ADR-NX-034; drag-drop residual.
