# Nexus One Platform

> Enterprise multi-tenant: CS, CRM, Omnichannel, Automação, KB, IA Corporativa — **RN-driven**, não CRUD.
> Stack: **Laravel 13 · PHP 8.5 · Sail · Telescope · Next.js · Reverb (rooms)**

## O que entra no Git (sistema)

| Path | Conteúdo |
|------|----------|
| `services/*/` | Microsserviços / web — README, `docs/`, `.env.example` |
| `docs/`, `architecture/` | Documentação do produto |
| `summaries/` | Summaries de sistema (não iteração de agente) |
| `docker-compose.yml` | MySQL + Redis compartilhados |

## O que NÃO entra no Git

| Path | Motivo |
|------|--------|
| `agents/`, `agent-runtime/` | Tooling de construção — não é o sistema |
| `docs/engineering/AGENTS_LOCAL.md` | Meta de agentes |
| `vendor/`, `node_modules/`, `.next/` | Build |
| `.env` real com chaves de LLM/produção | Segredo — use `.env.example` e copie local |

> Pedido de versionar `.env` dos serviços: versionamos **`.env.example`** (defaults Sail, sem API keys). Copie para `.env` / `.env.local` na máquina. Chaves reais nunca no git.

## Serviços

| Serviço | Path | Porta |
|---------|------|-------|
| Core Platform | `services/core-platform` | 8001 |
| Customer Experience | `services/customer-experience` | 8002 |
| Ticket Intelligence | `services/ticket-intelligence` | 8003 |
| Knowledge Intelligence | `services/knowledge-intelligence` | 8004 |
| AI Gateway | `services/ai-gateway` | 8005 |
| Workflow Engine | `services/workflow-engine` | 8006 |
| Billing | `services/billing` | 8007 |
| Analytics | `services/analytics` | 8008 |
| Web (Next.js) | `services/web` | 3000 |

Realtime / rooms: `docs/engineering/WEBSOCKETS_ROOMS.md` · ADR-NX-006

## Infra local

```bash
docker compose up -d   # mysql + redis
# depois: Sail em cada services/<api> + npm no web
```

## Decisões hard

Multi-tenant · money inteiro · ABAC · classificação de dados · AI Gateway · rooms com auth · front sem RN
