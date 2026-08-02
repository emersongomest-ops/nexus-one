# ADR-NX-030 — Live FX quotes (lab provider)

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-018 usa catálogo estático. Residual: feed HTTP live sem float no path money.

## Decisão

1. BFF `GET /api/fx/quotes` no Next (server-only fetch).  
2. Provider lab: AwesomeAPI `economia.awesomeapi.com.br` — host **allowlist** fixa (sem URL de usuário).  
3. Opt-in: `FX_LIVE_ENABLED=1`; senão ou falha → `LAB_FX_QUOTES`.  
4. Taxa: string → `rate_minor` via `rateStringToMinor` (sem `parseFloat`).  
5. Footer polla BFF; badge `lab` | `live`.

## Consequências

FX live residual **mitigado** no lab. Provedor contratado / cache Redis = depois.
