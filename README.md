# Nexus One Platform

> Enterprise multi-tenant: CS, CRM, Omnichannel, Automação, KB, IA Corporativa — **RN-driven**, não CRUD.
> Stack: **Laravel 13 · PHP ^8.5 · Sail 8.5 · Telescope · Next.js · Reverb (rooms)**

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
| **qualquer `.env`** | Segredo — **NUNCA** no git |
| `vendor/`, `node_modules/`, `.next/` | Build |

**Env:** só `.env.example` (variáveis listadas, `KEY`/`SECRET`/`VITE_*_KEY` **vazios**). Ver `docs/security/ENV_POLICY.md`.

```bash
cp services/core-platform/.env.example services/core-platform/.env
# preencher localmente — não commit
```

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
