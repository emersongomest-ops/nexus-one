# ADR-NX-033 — DSAR erase TI / KI / CX (lab)

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-029 fan-out já atingia todos os satélites, mas TI só respondia “no PII”
sem scrub de texto livre; KI/CX sem prova de endpoint + CX podia reter
`primary_contact_email` do titular.

## Decisão

1. **Core** envia `user_id` + `email`/`name` capturados **antes** da anonimização.  
2. **TI**: `eraseSubject` redige `ticket_messages.body` (author), `tickets.subject/description`
   (created_by) e limpa `assignee_user_id` — IDs opacos permanecem.  
3. **CX**: limpa `primary_contact_email` com match exato (case-insensitive); `owner`
   só se o mesmo account casar e-mail **e** nome.  
4. **KI** (e billing/analytics/WF): confirmam ausência de PII user-scoped — endpoint
   obrigatório responde `ok` (já via kit).  
5. Kit: `onErase(userId, ctx)` com `ctx.email` / `ctx.name` opcionais.

## Consequências

Residual **TI/KI/CX erase** mitigado. Encrypt amplo e re-processamento async = depois.
