# ADR-NX-023 — DSAR export and erasure (lab)

## Status

Aceito — 2026-08-02

## Contexto

LGPD exige portabilidade e eliminação. Satélites multi-serviço — lab faz Core-first.

## Decisão

1. `GET /api/v1/me/data-export` — JSON do titular (perfil, memberships, consents); self only.  
2. `POST /api/v1/me/erasure` — anonimiza user, suspende memberships, revoga tokens, limpa campos encrypted; confirmação `confirm: true`.  
3. UI Conta: export download + erase com confirm.  
4. Satélites: fan-out best-effort (ADR-NX-029 + ADR-NX-033) — chat, AIG, TI, CX, KI, billing, analytics, WF.

## Consequências

Fecha `D-ROAD-E` (mitigado). Erasure satélites via ADR-NX-029 + ADR-NX-033. Encrypt-at-rest inventário + consent PII: ADR-NX-037 (CX/chat residual).
