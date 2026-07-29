# ADR-NX-005 — AI Gateway obrigatório

## Status

Aceito — 2026-07-28

## Contexto

Acesso direto a LLM quebra guardrails, custo, citação e multi-provider.

## Decisão

Todo uso de LLM passa pelo AI Gateway (prompt registry/versioning, guardrails, router, cache, memory, eval, citations). Nenhum bounded context chama Gemini/OpenAI direto.

## Consequências

Observabilidade centralizada de tokens/custo; fallback e moderation únicos; policies de prompt versionadas.
