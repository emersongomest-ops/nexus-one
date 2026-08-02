# ADR-NX-023 — DSAR export and erasure (lab)

## Status

Aceito — 2026-08-02

## Contexto

LGPD exige portabilidade e eliminação. Satélites multi-serviço — lab faz Core-first.

## Decisão

1. `GET /api/v1/me/data-export` — JSON do titular (perfil, memberships, consents); self only.  
2. `POST /api/v1/me/erasure` — anonimiza user, suspende memberships, revoga tokens, limpa campos encrypted; confirmação `confirm: true`.  
3. UI Conta: export download + erase com confirm.  
4. Satélites (KI/chat/…) = residual best-effort (não bloqueia).

## Consequências

Fecha `D-ROAD-E` (mitigado). Erasure multi-serviço completo = residual TECH_DEBT.
