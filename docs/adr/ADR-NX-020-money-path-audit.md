# ADR-NX-020 — Money path audit gate

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-001 exige inteiro minor no domínio. Paths já usam `*_minor`, mas faltava gate de regressão e `fromDecimalInput(float)` contradizia o espírito do ADR.

## Decisão

1. Matriz viva em `docs/engineering/MONEY_PATH_MATRIX.md`.  
2. Testes de contrato nos paths quentes (billing, CX, analytics, FX).  
3. `Money::fromDecimalInput` **rejeita float** — só `string` decimal ou `int` (unidades principais na borda de parse).  
4. Formatação UI (`/100`, `/10**decimals`) permanece na borda de apresentação.

## Consequências

Epic E1; `D-ROAD-E` parcial até E4. Sem unificar VO core↔billing nesta fatia.
