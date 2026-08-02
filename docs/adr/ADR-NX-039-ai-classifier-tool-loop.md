# ADR-NX-039 — Moderation classifier + stream tool-loop

## Status

Aceito — 2026-08-02

## Contexto

ADR-NX-032/035: moderation rule-based; stream buffered sem multi-round tools. Residuais: classifier ML e tool-loop no stream.

## Decisão

1. **Classifier lab** (`moderationClassifier`): score de features (injection/secret/script/caps/length) — **não** é rede neural treinada; escala `flag`/`block` com labels `ml_classifier_*`.  
2. **Tool-loop** (`completeWithToolLoop`): máx. **2** rounds no OpenRouter — round 1 com tools allowlisted; se houver `native_tool_plan`, executa allowlist e round 2 sem tools.  
3. Usado em `POST /completions` e `POST /completions/stream` (stream continua buffered pré-token).  
4. Resposta inclui `tool_rounds`.

## Consequências

`D-AIG-04` residual classifier/tool-loop **mitigado** no lab. Residual: modelo ML treinado / dataset eval offline / tool protocol OpenAI nativo multi-turn.
