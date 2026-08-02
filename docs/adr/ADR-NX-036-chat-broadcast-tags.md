# ADR-NX-036 — Chat broadcast by allowlisted tags

## Status

Aceito — 2026-08-02

## Contexto

Broadcast de chat só filtrava por papel (`audience=role`). Dívida `D-CHAT-02`: operadores precisam mirar **características** (ex.: suporte, billing) sem inventar strings livres nem vazar attrs de plataforma como filtro ad-hoc.

## Decisão

1. Tags allowlisted no membership: `support | billing | ops | vip | engineering` (`ChatTag`).
2. Coluna JSON `tenant_memberships.tags`; PATCH membership sanitiza via allowlist.
3. Directory expõe `tags`, `attrs` (`platform_super`, `diagnostics`) e `tag_catalog`.
4. Audience `tag` no BFF web + notification; só **owner/admin**; resolve recipients por inclusão da tag no directory do tenant.
5. UI: ChatWidget opção “Por tag”; TeamPanel multi-select para atribuir tags.

## Consequências

- `D-CHAT-02` mitigado.
- Attrs no directory para visibilidade; filtro primário desta fatia = tag.
- Residual: free-form attrs de produto / taxonomia por tenant.
