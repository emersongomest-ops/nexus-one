# ADR-NX-006 — Stack: Laravel 13, PHP 8.5, Sail, Telescope, Next.js, Reverb

## Status

Aceito — 2026-07-28

## Contexto

Precisamos de stack Enterprise coerente para Core modular + microsserviços + UI real-time (rooms).

## Decisão

| Camada | Tecnologia |
|--------|------------|
| PHP | **^8.5** (obrigatório no `composer.json`; Sail runtime `8.5`) |
| Backend | **Laravel 13** (Sail, Telescope, queues, events) |
| Realtime | **Laravel Reverb** + broadcasting (Private/Presence channels = **rooms**) |
| Frontend | **React via Next.js** (App Router) |
| Local runtime | Docker Compose / Sail por serviço |

Rooms (convenção):

- `tenant.{tenantId}` — presença/broadcast tenant
- `tenant.{tenantId}.ticket.{ticketId}` — sala do chamado
- `tenant.{tenantId}.conversation.{conversationId}` — omnichannel/IA
- `tenant.{tenantId}.ops` — operação (filas, SLA alerts)

Autorização de channel sempre ABAC + `tenant_id`.

## Consequências

- Cada microsserviço em `services/<nome>/` com `docs/`, `.env`, README
- Next em `services/web/`
- LLM só via AI Gateway (ADR-NX-005); Reverb não substitui Gateway
- Fontes: Laravel 13.x docs (Sail, Telescope, Broadcasting/Reverb)
- **Backend polyglot:** ver **ADR-NX-008** (Laravel *ou* Node por capacidade; DB por serviço). Esta ADR cobre Core + Reverb + convenção de rooms + Next — não obriga todos os serviços a serem Laravel.

## Referências

- https://laravel.com/docs/13.x/sail
- https://laravel.com/docs/13.x/telescope
- https://laravel.com/docs/13.x/broadcasting (`php artisan install:broadcasting --reverb`)
