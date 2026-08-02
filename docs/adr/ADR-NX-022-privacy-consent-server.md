# ADR-NX-022 — Privacy consent server-side

## Status

Aceito — 2026-08-02

## Contexto

Banner LGPD só gravava `localStorage` — sem audit / versão de política.

## Decisão

1. Tabela `privacy_consents` (user_id, policy_version, purpose, accepted_at, ip/ua opcional).  
2. `GET/POST /api/v1/me/privacy-consent` (Sanctum + tenant).  
3. `PRIVACY_POLICY_VERSION` = `2026-08-02`.  
4. Web: localStorage = cache; autenticado sincroniza Core.

## Consequências

E3; e2e anônimo continua via cache local. DSAR (E4) referencia policy_version.
