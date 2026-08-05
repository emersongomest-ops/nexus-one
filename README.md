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

## Setup dos serviços Node — leia antes do primeiro `npm ci`

O `.npmrc` da raiz define **`ignore-scripts=true`**: nenhum script de `install`/`postinstall`
de dependência roda automaticamente. É a proteção contra o vetor de ataque mais comum do
npm — pacote comprometido executando código na hora do install, com as credenciais de quem
instalou (dev ou runner de CI).

O custo é que **módulo nativo não compila sozinho**. Hoje a lista é exatamente um pacote,
`better-sqlite3`, usado por 5 serviços. Depois de clonar ou de qualquer `npm ci`:

```bash
cd services/ticket-intelligence   # idem: analytics, ai-gateway, workflow-engine, notification
npm ci
npm run setup                     # compila o binário nativo — SEM isto, 29 testes falham
```

**Sintoma quando esquece:** erro citando `better_sqlite3.node` não encontrado, em
`build/Release/`. Não é corrupção de dependência — é só o passo acima faltando.

Duas armadilhas comprovadas neste repo:

- `npm rebuild better-sqlite3` **sozinho não resolve**. O `ignore-scripts` vale também para
  o rebuild: o npm responde `rebuilt dependencies successfully` e não gera o binário. O
  `--ignore-scripts=false` do `npm run setup` é obrigatório.
- O `esbuild` (via vitest) *parece* precisar do postinstall, mas não precisa — resolve por
  `optionalDependency` com binário pronto. Não adicione exceção para ele.

Ao incluir dependência nova com script de install, avalie se é mesmo necessária; se for,
adicione o rebuild explícito ao `scripts.setup` do serviço e ao `Dockerfile`, para a
allowlist continuar auditável.

## Decisões hard

Multi-tenant · money inteiro · ABAC · classificação de dados · AI Gateway · rooms com auth · front sem RN
