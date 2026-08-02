# ADR-NX-018 — Footer FX quotes (lab catalog)

## Status

Aceito — 2026-08-02

## Contexto

Epic D3: cotações no rodapé. Sem provedor FX contratado; money continua inteiro (ADR-NX-001).

## Decisão

1. Catálogo lab em `services/web/src/lib/fxQuotes.ts` (pares USD/BRL, EUR/BRL).  
2. Taxa = inteiro + `decimals` (ex.: `54200` + 4 → 5,4200).  
3. `WorkspaceFooter` exibe strip + `as_of`; label “lab”.  
4. Feed HTTP live = residual (allowlist + contrato).

## Consequências

- `D-ROAD-D` avança.  
- KI UI = D4.
