# Architecture — Nexus One

> Stack vigente: **ADR-NX-006** (Laravel 13, PHP 8.5, Sail, Telescope, Next.js, Reverb rooms).

## Stack

| Camada | Tecnologia |
|--------|------------|
| PHP | **^8.5** (Sail image `sail-8.5/app`) |
| Backend | Laravel 13 + Sail + Telescope |
| Realtime | Laravel Reverb — Private/Presence = **rooms** |
| Frontend | Next.js (React, App Router) |
| Dados locais | MySQL 8.4 + Redis (`docker-compose.yml`) |

Código por capacidade: `services/<nome>/` (cada um com `docs/` + `.env.example`).

## Estilo de deploy

- **Core Platform**: monólito modular Laravel
- **CX, TI, KI, AI Gateway, Analytics, Workflow, Billing**: microsserviços Laravel
- **web**: Next.js

## Multi-tenancy / Money / ABAC / Classificação / IA

Inalterados — ADR-NX-001…005. Pipeline e knowledge: `docs/ai/`.

## Rooms (resumo)

`tenant.{id}` · `tenant.{id}.ticket.{ticketId}` · `tenant.{id}.conversation.{id}` · `tenant.{id}.ops`  
Detalhe: `docs/engineering/WEBSOCKETS_ROOMS.md`.
