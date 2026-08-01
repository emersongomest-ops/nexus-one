# Dívida técnica — Nexus One

Inventário vivo (RNF-NX-004 G4). Débito aceito só com ADR + **data de expiração ≤ 14 dias** quando tocar path de produção.

Severidade: **P0** bloqueia prod · **P1** incompleto vs ADR · **P2** lab/ops · **P3** higiene/docs.

Última revisão: 2026-08-01 · Fatia paga: **P3 higiene** (este arquivo + i18n/docs).

---

## P1 — Produto e arquitetura

| ID | Dívida | Evidência | Expira / próximo |
|----|--------|-----------|------------------|
| D-AIG-01 | AI Gateway OpenRouter configurável; **sem chave → stub** | `config.ts` + `openrouter.ts`; ADR-NX-005 | **mitigado** 2026-08-01 — falta só chave em `.env` |
| D-AIG-02 | Sem Memory / Conversation State server-side; histórico em `localStorage` | `AiAssistPanel.tsx` | Fatia Conversation State |
| D-AIG-03 | Sem SSE/streaming / rooms de conversation | `services/ai-gateway/docs/rooms.md` | Após provider |
| D-AIG-04 | Moderation, tool calling, eval, hallucination não implementados | `docs/ai/AI_GATEWAY.md` | Roadmap AIG |
| D-KI-01 | Neo4j / vector store adiado | decision-log 2026-07-29; DOM-KI | Quando DOM-KI vector |
| D-KI-02 | PDF/DOCX/XLSX nativo + OCR ausente | `knowledgeFile.ts` | Parser fatia |
| D-AUTHZ-01 | ADR-NX-002 ABAC vs RBAC (`canManageTenant`) | ADR-NX-002; `web/src/lib/api.ts` | ADR revisado ou migração |
| D-NOTIF-01 | Consumer = log sink; saga multi-serviço GAP | MICRO_FAILURES; decision-log | Sink real (email/push) |
| D-CHAT-01 | DM via Notification SQLite — sem sync multi-device | `ChatStore` | Canal produto / Reverb |
| D-CHAT-02 | Broadcast “características” = só papel | fatia chat | Tags/attrs |
| D-PERF-01 | Saga multi-serviço | MICRO_PERF_MATRIX #2 | Onde RN exigir |
| D-TEST-01 | Pact formal não adotado | MICRO_FAILURES | Contratos Zod OK |

## P2 — Segurança / lab

| ID | Dívida | Evidência |
|----|--------|-----------|
| D-SEC-01 | npm audit high (postcss/sharp via Next) | `docs/security/VULN_FAILURES.md` |
| D-SEC-02 | `ALLOW_TEST_ENDPOINTS=1` no Dockerfile notification | lab → override em prod |
| D-SEC-03 | mTLS interno N/A (lab HTTP) | MICRO_FAILURES |
| D-OPS-01 | Budgets STRICT Win Docker ≠ Linux | MICRO_FAILURES |

## P3 — Higiene

| ID | Dívida | Status |
|----|--------|--------|
| D-DOC-01 | `summaries/current_iteration.summary.md` obsoleto | **pago** 2026-08-01 |
| D-DOC-02 | i18n `ticketsScopeNote` mentia (chat/IA “fora do MVP”) | **pago** 2026-08-01 |
| D-DOC-03 | TRACE / decision-log sem fatias chat/IA | **pago** 2026-08-01 |
| D-GIT-01 | Working tree com centenas de M por CRLF/noise | **mitigado**: `.gitattributes` `eol=lf`; limpeza seletiva sob demanda (não mass-checkout) |

## Aceito por design (não pagar agora)

- Stub LLM até fatia de provider (ADR-NX-005).
- Neo4j adiado com decisão datada.
- Auth `dev` headers só teste.
- Histórico IA local na fatia ChatGPT-style (plano aprovado).

## Ordem de pagamento restante

1. ~~P3 higiene~~ (feito)
2. IA: provider real **ou** ADR com expiração do stub; depois Conversation State; depois SSE
3. KI: PDF/XLSX; roadmap Neo4j/embeddings
4. Authz: ADR RBAC explícito **ou** roadmap ABAC
5. Notification: sink real + saga só onde RN exigir
