# ADR-NX-002 — Autorização ABAC contextual

## Status

Aceito — 2026-07-28

## Contexto

Perfis RBAC simples não cobrem: “supervisor fecha ticket, mas não Premium, salvo tempo>6m OU grant especial OU plantão”.

## Decisão

ABAC: subject attributes + action + resource attributes + environment/context. Policies versionadas por tenant. Deny by default.

## Consequências

Motor de policy no Core; avaliação auditável; front só esconde UX — decisão real no backend.
