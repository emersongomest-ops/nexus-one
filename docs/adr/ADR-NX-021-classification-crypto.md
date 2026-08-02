# ADR-NX-021 — Classification runtime + crypto

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-003 / RN-SEC-001 / RN-KI-002: enum `DataClassification` existia sem enforce; crypto só em `notes_internal`.

## Decisão

1. KI docs/chunks carregam `classification` (default `internal`).  
2. Retrieve **exclui** `confidential` / `restricted` por default (`allowsAiRetrievalByDefault`).  
3. Core: `support_pin` (Confidencial) encrypted-at-rest além de `notes_internal`.  
4. Email permanece plaintext (necessário p/ login).

## Consequências

E2; DSAR/export (E4) usa os mesmos níveis. Sem redaction global de logs nesta fatia.

**Addendum 2026-08-02:** inventário + consent IP/UA — [ADR-NX-037](./ADR-NX-037-encrypt-at-rest-inventory.md).
