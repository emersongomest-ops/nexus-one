# ADR-NX-008 — Serviços independentes, polyglot (Laravel | Node), DB por serviço

## Status

Aceito — 2026-07-29

## Contexto

Nexus One é plataforma multi-capacidade. Forçar um único runtime backend empurra RN para o lugar errado e impede escolhas por carga (I/O LLM, CPU billing, realtime).  
Já existe front **React/Next** (`services/web`) e pastas por domínio (`ticket-intelligence`, `billing`, `analytics`, …).

Do ponto de vista do **cliente** (humano ou app), existe **um sistema** — não N produtos com N logins.

## Decisão

1. **Um serviço = um bounded context de negócio** (ver `docs/domains/INDEX.md`). Deploy independente.
2. **Polyglot backend:** cada serviço escolhe **Laravel 13 (PHP 8.5)** *ou* **Node (TypeScript)** conforme a natureza da capacidade — não por preferência do sprint.
3. **Frontend único de produto:** **Next.js (App Router)** em `services/web` — consome APIs REST (e SOAP só onde ADR-NX-007 exigir); sem RN no front (RNF-NX-002).
4. **Polyglot persistence:** **cada serviço tem o(s) próprio(s) banco(s)** (Postgres/MySQL/Redis/etc. conforme o serviço). **Proibido** schema compartilhado escondido entre serviços (reforça ADR-NX-004). Integração só por **API/contrato + eventos** + `correlation_id` / `request_id`.
5. **SSO / sessão única (obrigatório):**
   - Login **somente** no Core (`POST /api/v1/auth/token` + fluxos de reset).
   - O cliente **nunca** faz login de novo ao chamar Ticket, Billing, Analytics, etc.
   - O mesmo `Authorization: Bearer <token Sanctum/JWT>` + `X-Tenant-Id` (e `X-Correlation-Id`) vai para todos os serviços.
   - Demais serviços **validam** o token via **introspect** (`GET` Core `/api/v1/me` ou JWKS) — **sem** tabela `users` local e **sem** tela/endpoint de login próprio.
   - `NEXUS_AUTH_MODE=dev` (headers `X-User-Id` / role) é **somente teste/local** — proibido em produção.
6. **Observabilidade obrigatória** em todo serviço (ver RNF-NX-005): logs estruturados, métricas, traces, TRACEABILITY de RN→commit→teste.

### Matriz inicial (pode evoluir por ADR filho)

| Serviço | Stack preferida | Persistência (exemplo) | Motivo |
|---------|-----------------|------------------------|--------|
| `core-platform` | Laravel 13 | Postgres/MySQL | Identity, Org, Membership, ABAC — **único emissor de sessão** |
| `ticket-intelligence` | **Node (TypeScript)** | DB próprio (SQLite local → Postgres) | DOM-TI; SLA/eventos; decisão 2026-07-29 |
| `billing` | Laravel 13 | DB próprio | Money VO / RN-BILL-* já em PHP |
| `analytics` | **Node (TypeScript)** | DB analítico / SQLite meta | DOM-AN; decisão 2026-07-29 |
| `ai-gateway` | Node | Redis + store próprio | LLM I/O, tokens (RN-BILL-002) |
| `customer-experience` | Node *ou* Laravel | DB próprio | omnichannel |
| `knowledge-intelligence` | Node | vector DB + docs store | embeddings |
| `workflow-engine` | Node *ou* Laravel | DB próprio | orquestração + correlation_id |
| `web` | Next.js | — (BFF opcional) | UI — um login; reusa o mesmo Bearer |

Escolha Laravel vs Node **nova** exige nota no decision-log citando RN/RNF.

## Consequências

- Extração Ticket/Billing/Analytics do Core deixa de ser opcional — é alinhamento a esta ADR.
- CI/CD, Sail/Compose e portas por serviço (`README` de cada um).
- ADR-NX-006 continua válido para **Core + Reverb rooms + Next**; deixa de implicar “todo backend = só Laravel”.
- Monitoramento/rastreio cross-service é requisito de aceite (RNF-NX-005), não nice-to-have.
- Web (ou BFF) guarda **um** token; falha 401 em qualquer serviço → renovar/relogin **só** no Core.

## Alternativas rejeitadas

- Monólito único com schemas misturados.
- Front com RN de domínio.
- Microsserviço sem DB próprio “usando o do Core por enquanto” sem ADR de exceção ≤14 dias.
- **Login por serviço** / credenciais duplicadas / OAuth separado por capacidade (quebra UX de “um sistema”).
