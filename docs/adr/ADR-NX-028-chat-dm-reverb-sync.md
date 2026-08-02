# ADR-NX-028 — Chat DM multi-device sync (Reverb)

## Status

Aceito — 2026-08-02

## Contexto

DMs vivem no SQLite do notification (`ChatStore`). Badge/inbox só atualizam por poll (~25s). Outro device/aba não vê mensagem na hora (`D-CHAT-01`).

## Decisão

1. Canal privado `tenant.{tenantId}.user.{userId}` (membership + self).  
2. Ao `POST /chat/messages`, notification chama Core `POST /api/v1/internal/chat/dm` (token interno).  
3. Core emite `ChatDmReceived` (`chat.dm`) nas PrivateChannels do **remetente** e de cada **destinatário** (multi-device do mesmo user).  
4. Sem `CORE_BROADCAST_URL` + `NEXUS_INTERNAL_TOKEN` → no-op (fail-open lab).  
5. Web: Echo `private` no canal do usuário; ao `chat.dm` → refresh inbox/thread.

## Consequências

- `D-CHAT-01` mitigado no lab.  
- Body da DM via Reverb (mesmo trust boundary do JWT/membership).  
- Residual: ownership cross-tenant directory; tags → ADR-NX-036.
