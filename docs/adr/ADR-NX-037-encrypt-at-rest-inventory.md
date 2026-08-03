# ADR-NX-037 — Encrypt-at-rest amplo (inventário + consent PII)

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-021 cobriu `notes_internal` + `support_pin`. Residual Epic E (`D-ROAD-E`): expandir encrypt-at-rest para outros campos Confidencial/Restrito sem quebrar login (email plaintext).

## Decisão

1. Inventário vivo em `docs/security/SENSITIVE_FIELDS.md` (fonte de verdade do que exige encrypt).  
2. **Esta fatia:** `privacy_consents.ip` e `privacy_consents.user_agent` → cast `encrypted` (colunas TEXT).  
3. Email de login / membership tags / money integers → **não** encrypt (necessidade operacional / ADR-001).  
4. Residuais explícitos: CX `primary_contact_email`, corpos de chat/AIG, secrets de satélite Node (AES envelope com chave dedicada).

## Consequências

`D-ROAD-E` residual encrypt **parcialmente pago**. Próximo: CX contact + chat body quando RN exigir.


## Update 2026-08-03 (CX contact)

- `accounts.primary_contact_email` sealed at rest with AES-256-GCM (`enc:v1:`), key from `CX_PII_KEY` / `NEXUS_INTERNAL_TOKEN`.
- Legacy plaintext migrates on next write; API still returns plaintext to authorized callers.
- Residuals: chat body, AIG messages.
