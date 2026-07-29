# Nexus One Platform

> Plataforma Enterprise multi-tenant: Customer Success, CRM, Atendimento Omnichannel, Automação, Knowledge Base e IA Corporativa.
> Guiada por **regras de negócio complexas**, não por CRUD.
> Pasta: `projects/nexus-one/` · Criado: 2026-07-28

## Escopo deste repositório

Toda a documentação, arquitetura, RNs/RFs e configuração de engenharia **deste produto** vivem aqui e limitam-se a este contexto.

| Versionado (git) | Não versionado (local) |
|------------------|-------------------------|
| `docs/`, `architecture/`, `summaries/`, `prompts/` (produto) | `agents/`, `agent-runtime/` — configs de agentes para construir o código |
| README, CHANGELOG, .gitignore | `.env`, secrets, `graphify-out/cache` |

## Capacidades (domínios)

| Capacidade | Forma | Responsabilidade |
|------------|-------|------------------|
| Core Platform | Monólito modular | Identity, IAM, Org, Permission, Feature Flag, Workflow, Audit, Notification, Settings, Localization, Billing (extraível) |
| Customer Experience | Microsserviço | Clientes, empresas, contatos, histórico, relacionamentos, lead score, health, CS |
| Ticket Intelligence | Microsserviço | Triagem, classificação, priorização, SLA, sugestão atendente/resposta, sentimento |
| Knowledge Intelligence | Microsserviço | Artigos versionados + pipeline chunk→embed→index→cache→IA |
| AI Gateway | Microsserviço | Prompt*, guardrails, tools, retriever, router, memory, eval, citations |
| Workflow Engine | Módulo/produto | Regras SE/ENTÃO sem código |
| Billing | Módulo/serviço | Assinaturas, uso IA/tokens/storage, créditos, tributação |
| Analytics | Serviço | Dashboards técnicos, negócio, IA, SLA, financeiro (projeções) |

Detalhe: `docs/domains/`, `architecture/README.md`.

## Metas de documentação

| Artefato | Meta |
|----------|------|
| Regras de Negócio (RN) | 500+ |
| Requisitos Funcionais (RF) | 300+ |
| Requisitos Não Funcionais (RNF) | 150+ |
| Casos de Uso (UC) | 100+ |
| Eventos de Domínio | 200+ |
| ADRs | 100+ |
| Diagramas | 30+ |

Progresso: `docs/engineering/DOCUMENTATION_TARGETS.md`.

## Decisões hard (já vigentes)

- Multi-tenant
- Domínio por **capacidade**, não só por entidade
- Dinheiro: **inteiros** (centavos) + currency — nunca decimal no domínio
- Autorização: **ABAC** contextual
- Dados com **classificação** (Público→Restrito) influenciando crypto/logs/IA/export
- IA nunca “solta”: playbook + regras + histórico + contrato + políticas
- Evolução de conhecimento: salvar playbook/regra → versionar → chunk → embed → índice (sem deploy de código)

## Critério de validação (fase 0 — scaffolding)

- [x] Pasta dedicada `projects/nexus-one`
- [x] Visão + domínios + ADRs seed documentados
- [x] `agents/` e `agent-runtime/` presentes localmente e **ignorados pelo git**
- [ ] Primeiras fatias de RN/RF com IDs rastreáveis
- [ ] Runtime Docker quando stack for definida

## Relação com o Portfólio

O monorepo Portfólio só **cataloga** este experimento. Código e docs do Nexus vivem no **git próprio** deste diretório.
