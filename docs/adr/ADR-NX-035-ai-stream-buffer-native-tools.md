# ADR-NX-035 — AI stream buffer + OpenRouter native tools (lab)

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-032: OpenRouter stream emitia tokens **antes** da moderação de output;
tool calling era só planner determinístico.

## Decisão

1. **Stream buffer:** `collectOpenRouterStream` acumula resposta → `runPostLlmGate`
   → só então emite `token`/`done` (`moderation_buffered: true` no meta/done).  
2. **Native tools:** `completeViaOpenRouter` envia `tools` allowlisted (OpenAI schema);
   `tool_calls` do modelo passam por `parseNativeToolCalls` + merge com planner.  
3. Stream ainda **sem** multi-round tool loop (residual).

## Consequências

Residuais ADR-032 (buffer + native tools) **mitigados**. ML classifier / eval dataset /
tool-loop em stream = depois.
