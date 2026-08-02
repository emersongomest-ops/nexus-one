# Docs — ai-gateway

Prompt registry, guardrails, router, retriever, citations, eval.  
**Conversation State:** SQLite (`conversationStore.ts`) — CRUD + completions multi-turn.  
Realtime: SSE + fan-out Reverb conversation rooms (ADR-NX-027).  
Guardrails: moderation + allowlisted tools + eval/hallucination (ADR-NX-032).
