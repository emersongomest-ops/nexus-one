# AI Gateway

Nunca acoplar a UI/serviço de domínio direto a um provider (Gemini etc.).

## Componentes internos

Prompt Builder · Prompt Registry · Prompt Versioning · Guardrails · Moderation · Tool Calling · Context Builder · Retriever · Fallback · LLM Router · Cache · Memory · **Conversation State (SQLite)** · Evaluation · Hallucination Detection · Confidence Score · Citation Engine

## Conversation State (D-AIG-02)

- Persistência no próprio `ai-gateway` (`DATABASE_PATH`, default `./data/ai-gateway.sqlite`).
- Isolamento por `tenant_id` + `user_id` do principal (anti-IDOR).
- APIs: `GET/POST /api/v1/ai/conversations`, `GET/PATCH/DELETE /:id`, `POST /import`.
- `POST /api/v1/ai/completions` carrega histórico do store (fonte da verdade), persiste turn user+assistant, auto-título na 1ª mensagem.
- UI (`AiAssistPanel`) usa BFF `/api/ai/conversations*`; migração one-shot de `localStorage` via `/import`.
- SSE / rooms: ainda GAP (D-AIG-03).

## Regra de ouro

Pergunta do tipo “meu boleto venceu” → playbook financeiro + regra da empresa + histórico + contrato + política financeira → resposta **com citações**. A IA não responde “solta”.

Ver `PIPELINE.md`.
