# Architecture — Nexus One

> Fonte: visão do produto 2026-07-28. Código ainda não gerado.

## Estilo

- **Core Platform**: monólito modular (bounded contexts extraíveis)
- **Customer Experience, Ticket Intelligence, Knowledge Intelligence, AI Gateway, Analytics**: microsserviços (ou módulos isolados até split)
- **Workflow Engine** e **Billing**: módulos com fronteira clara (podem virar produto/serviço)

## Capacidade → fronteira

Ver `docs/domains/INDEX.md`.

## Multi-tenancy

Todo agregado relevante carrega `tenant_id`. Isolamento em query, cache, índice vetorial e logs.

## Dinheiro (ADR-NX-001)

```
amount = 125990   # inteiro (menor unidade)
currency = BRL
```

UI formata; domínio nunca usa float/decimal binário para money.

## Autorização (ADR-NX-002)

ABAC: sujeito + ação + recurso + contexto (ex.: Premium, tempo de empresa, plantão).

## Classificação de dados (ADR-NX-003)

Nível (Público / Interno / Confidencial / Restrito) governa crypto, audit, export, exposição à IA.

## Pipeline IA (pergunta)

```
Classificador → Intenção → Sentimento → Permissão
→ Retriever vetorial → SQL → Histórico → Perfil
→ Prompt Builder → LLM → Guardrails → Resposta
→ Feedback → Aprendizado
```

Detalhe: `docs/ai/PIPELINE.md`, `docs/ai/AI_GATEWAY.md`.

## Knowledge publish

```
Publicar → Chunking → Embeddings → Versionamento
→ Índice vetorial → Cache → Disponível para IA
```

## Observabilidade IA/ticket

Rastrear: custo, tokens, latência, chunks, embedding, modelo, cache hit, provider — por request/ticket.
