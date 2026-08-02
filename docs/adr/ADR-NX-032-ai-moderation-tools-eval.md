# ADR-NX-032 — AI Gateway moderation, tools, eval (lab)

## Status

Aceito — 2026-08-02

## Contexto

`D-AIG-04`: componentes Moderation / Tool Calling / Evaluation / Hallucination
listados em `AI_GATEWAY.md` e ADR-NX-005, mas ausentes no runtime.

## Decisão

1. **Moderation** rule-based (input/output): block injection, jailbreak, secret
   patterns → `422 MODERATION_BLOCKED` (input) ou refusal (output).  
2. **Tool calling** allowlisted (`GET /tools` + planner determinístico):
   `knowledge.retrieve`, `ticket.checklist`, `datetime.utc_now`.  
3. **Eval/hallucination**: heurísticas pós-LLM → `eval` + `confidence` derivados
   (coverage, risk, tools, moderation flags).  
4. Wire em `completions` e `completions/stream` (stub gateia antes do chunk;
   OpenRouter residual: tokens já enviados se output bloquear).

## Consequências

`D-AIG-04` **mitigado** no lab. Residual: classifier ML, eval dataset offline,
tool-loop multi-round em stream (ADR-NX-035 mitiga buffer + native tools no POST).
