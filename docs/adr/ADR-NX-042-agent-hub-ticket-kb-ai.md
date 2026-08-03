# ADR-NX-042 — Agent hub unifica Ticket + Knowledge + IA

## Status

Aceito — 2026-08-03

## Contexto

`D-KI-AGENT` (TECH_DEBT): Ticket, Base e IA existiam em superfícies separadas. ADR-NX-009 define KI como agente de retrieve (não CRUD); o produto pedia um fluxo LLM-like único.

## Decisão

1. UI **Agente** (`AgentHubPanel`) na nav: ticket → `askKnowledgeAgent` (citations) → `suggestTicketReply` (owner/admin) → `replyToTicket`.  
2. Prompts/query compartilhados em `agentHub.ts` (Tickets drawer + hub).  
3. Knowledge panel e AI chat genérico permanecem; o hub é o caminho operacional unificado.  
4. Sem JOIN cross-service — só BFF/API existentes (ADR-NX-008/009).

## Consequências

- `D-KI-AGENT` **mitigado**.  
- Streaming/Reverb no hub = residual (usa complete sync; chat IA continua com rooms).  
- **T4 (2026-08-03):** copy/UI distingue papéis — Agente = mesa do ticket; Base = biblioteca/ingest; IA = chat livre (`knowledgeTitle` deixa de ser “Agente de conhecimento”; `panel-role-note` em cada superfície).
