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

## Streaming (D-AIG-03)

- `POST /api/v1/ai/completions/stream` — SSE (`meta` / `token` / `done` / `error`).
- Stub faz chunk de palavras; OpenRouter usa `stream: true`.
- BFF: `/api/ai/completions/stream`; UI consome via `completeAiStream`.
- Room hint no `meta.room` + `stream_id`; **fan-out Reverb** via Core bridge (ADR-NX-027) — evento `conversation.ai`.

## Moderation / Tools / Eval (D-AIG-04 · ADR-NX-032)

- Input moderation → `422 MODERATION_BLOCKED` (injection / jailbreak / secrets).
- Output moderation → refusal localizada se bloquear.
- Tools allowlisted: `GET /api/v1/ai/tools`; planner + **OpenRouter native tools** (ADR-NX-035).
- Stream: tokens só após gate (`moderation_buffered`) — ADR-NX-035.
- `eval` + `confidence` pós-LLM (hallucination risk, citation coverage, tools, flags).
- BFF: `/api/ai/tools`; UI mostra meta de confiança na bolha.

## Citations / Knowledge (ADR-NX-009)

- AIG chama o **agente KI** via `POST {KI_BASE_URL}/api/v1/knowledge/context` (`kiSearch.ts`) — citations + `context_pack`.
- Resposta traz `citations[]` com `source=knowledge://{doc}#{chunk}`, `version`, `score`.
- Sem `KI_BASE_URL` ou KI indisponível → citations vazias (fail-open, timeout 2.5s).
- Não usar `GET /search` (deprecated no KI).

## Regra de ouro

Pergunta do tipo “meu boleto venceu” → playbook financeiro + regra da empresa + histórico + contrato + política financeira → resposta **com citações**. A IA não responde “solta”.

Ver `PIPELINE.md`.
