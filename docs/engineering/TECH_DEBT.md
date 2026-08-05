# Dívida técnica — Nexus One

Inventário vivo (RNF-NX-004 G4). Débito aceito só com ADR + **data de expiração ≤ 14 dias** quando tocar path de produção.

Severidade: **P0** bloqueia prod · **P1** incompleto vs ADR · **P2** lab/ops · **P3** higiene/docs.

Última revisão: 2026-08-03 · Fatia: auditoria técnica (ver `AUDIT_2026-08-03.md`).



---

## P1 — Produto e arquitetura

| ID | Dívida | Evidência | Expira / próximo |
|----|--------|-----------|------------------|
| D-AIG-01 | AI Gateway OpenRouter configurável; **sem chave → stub** | `config.ts` + `openrouter.ts`; ADR-NX-005 | **mitigado** 2026-08-01 — falta só chave em `.env` |
| D-AIG-02 | Memory / Conversation State server-side | `conversationStore.ts` + BFF + `AiAssistPanel` | **pago** 2026-08-01 |
| D-AIG-03 | SSE/streaming HTTP ok; **rooms Reverb** ainda GAP | ADR-NX-027; reverbFanout.ts | **mitigado** 2026-08-02 — Core bridge + presence; token batch residual |
| D-AIG-04 | Moderation, tool calling, eval, hallucination | ADR-NX-032+035+039; moderation/tools/evalGate/toolLoop | **mitigado** 2026-08-02 — ML treinado / eval dataset residual |
| D-KI-01 | Stack C Neo4j+pgvector + `KI_STRICT_STACK`; lab stub default off-strict | ADR-NX-010; `tests/stackC.smoke.test.ts` | **mitigado** 2026-08-01 — smoke publish→restart→retrieve OK (`:5440`) |
| D-PERF-KI-01 | **Busca da Base não escala**: sem índice ANN (`ivfflat`/`hnsw`) em `embedding_vec`, o `ORDER BY <=>` faz KNN exato = varredura completa; o fallback sem pgvector não tem `LIMIT` e carrega TODOS os chunks do tenant na memória do Node (e é o caminho ativo, pois `KI_STRICT_STACK` não está setado no compose); `publish()` faz embed+INSERT sequenciais em `for`. Medido: 50→800 docs derruba throughput de `/retrieve` 1234→215 rps (p50 6→38ms). | `knowledge-intelligence/src/db/pgStore.ts`; medição em `AUDITORIA_ESTADO_E_BACKLOG.md` §2 | **aberto** 2026-08-05 — PERF-01/02/03 |
| D-AUTHZ-02 | **Forks de `auth.ts`/`introspectGate.ts`** em ticket-intelligence e analytics (522 linhas duplicadas do satellite-kit) — o fork perdeu o campo `capabilities` e desligou silenciosamente o enforcement por perfil naquele serviço | `packages/satellite-kit/src/{auth,authz,introspectGate}.ts` | **pago** 2026-08-05 — forks removidos, regra centralizada em `authz.ts`, regressão fixada em `tests/authzRegression.test.ts` e no e2e `micro-adequacy.spec.ts` |
| D-KI-02 | OCR de imagem ausente; PDF/DOCX/XLSX texto nativo OK | ADR-NX-026; knowledgeOcr.ts | **mitigado** 2026-08-02 — tesseract.js por+eng; qualidade/server residual |
| D-AUTHZ-01 | ABAC attributes (`platform.super`) vs UX `canManageTenant`; profile `capabilities` eram só hint (não enforced) | ADR-NX-011; TenantPolicy; `PermissionCapability.php` | **mitigado** 2026-08-05 (B3 R5-01 + R6 follow-up) — enforcement real para `team.manage` (invite, Core), `permissions.manage` (auto-escalação fechada em `PermissionProfilePolicy::manage()`, Core), `alerts.send` (notification), `billing.manage` (billing — introspect agora propaga `capabilities`, antes era descartado em silêncio), `tickets.manage` (ticket-intelligence), `workflows.manage` (workflow-engine), `knowledge.manage` (knowledge-intelligence — inclui fechar o `publishHandler`, que não tinha NENHUM gate de role/capability antes). Modelo: profile ausente na membership do ATOR = role-only (compat); profile presente = role AND capability. Residual deliberado: `diagnostics.view` continua hint — `viewDiagnostics()` não recebe `Tenant`, é flag de plataforma (`platform_diagnostics`) sem role ceiling de tenant para estreitar; tornar isso real exigiria uma feature nova de delegação de diagnóstico por tenant (decisão de produto, não bug) |
| D-ROAD-B | Planos + limite usuários + incluir membro (não convite) | ADR-NX-012+040 | **mitigado** 2026-08-02 — seats+include+sync HTTP; reconciliação cancel residual |
| D-ROAD-C | Epic C (SLA + kanban/GMUD + team/area) | ADR-NX-013..015+**043** | **mitigado** 2026-08-03 — entity GMUD + work boards; legacy status `gmud` back-compat |



| D-ROAD-D | Epic D (avatar, tema misto, cotações, KI lista docs) | ADR-NX-016..019+030 | **mitigado** 2026-08-02 — FX live ADR-030; CRUD KI residual |



| D-ROAD-E | LGPD, crypto sensíveis, auditoria money int em todo path | ADR-NX-001..023+029+033+037 | **mitigado** 2026-08-02 — residual: CX contact / chat-AIG body encrypt |
| D-OBS-UI | Grafana/Loki/Jaeger/Prometheus sem superfície no produto | ADR-NX-024; ServicesHubPanel | **mitigado** 2026-08-02 — links lab; dashboards Grafana residual |
| D-WF-NOCODE | Workflows lab ≠ builder nocode | ADR-NX-031+034+038; ruleStore SQLite | **mitigado** 2026-08-02 — form + canvas DnD + SQLite; graph editor free-form residual |
| D-KI-AGENT | Unificar Ticket/Base/IA como agente LLM-like | ADR-NX-009/010/042; `AgentHubPanel` | **pago** 2026-08-03 — T4 copy Agente≠Base≠IA; streaming no hub residual |
| D-NOTIF-01 | Consumer = log sink; saga multi-serviço GAP | ADR-NX-025+041; deliverySink+emailProvider | **mitigado** 2026-08-02 — JSONL+webhook+email HTTP; SMTP nativo + saga residual |
| D-CHAT-01 | DM via Notification SQLite — sem sync multi-device | ADR-NX-028; chatFanout.ts | **mitigado** 2026-08-02 — private user room + Core bridge |
| D-CHAT-02 | Broadcast “características” = só papel | ADR-NX-036; ChatTag + audience=tag | **mitigado** 2026-08-02 — attrs taxonomia livre residual |
| D-PERF-01 | Saga multi-serviço | MICRO_PERF_MATRIX #2 | Onde RN exigir |
| D-TEST-01 | Pact formal não adotado | MICRO_FAILURES | Contratos Zod OK |
| D-PROC-TDD | Fatias code-first vs TESTING_GUIDE | regra `11-tdd-security-load.mdc` | **pago** 2026-08-03 — `tools/quality-baseline.sh` + `QUALITY_BASELINE.md` (T9) |
| D-LOAD-10K | Profile `scale-10k` só executou até 2k VUs | `scale-ramp-2k-last-report.json` + AUDIT PERF-01 | **mitigado** rótulo honesto; residual: 5k/10k Linux nativo |
| D-LOG-SVC | Label `service` + kit logger unificado | satellite-kit + OBSERVABILITY_GUIDE | **pago** 2026-08-01 (analytics/TI → kit; notif contrato espelhado) |

## P2 — Segurança / lab

| ID | Dívida | Evidência |
|----|--------|-----------|
| D-SEC-01 | npm audit high (postcss/sharp via Next) | `VULN_FAILURES.md` — AUDIT SEC-01; monitorar Next estável |
| D-SEC-02 | `ALLOW_TEST_ENDPOINTS=1` no Dockerfile notification | lab → override em prod |
| D-SEC-WEB-ROOT | Web Dockerfile sem USER não-root | **pago** 2026-08-03 — `USER node` + chown (`AUDIT_2026-08-03.md`) |
| D-SEC-CSP | CSP `unsafe-eval` em prod + `connect-src` hardcoded localhost | **mitigado** 2026-08-03 — `next.config.ts` sem eval em prod; hosts via `NEXT_PUBLIC_*`; `unsafe-inline` residual |
| D-SEC-PROBES | `/api/probes` sem auth/rate-limit (amplificação) | **pago** 2026-08-03 — Bearer+tenant + FixedWindowLimiter |
| D-SEC-AIPROXY | `proxyAi` fetch sem timeout | **pago** 2026-08-03 — Abort 15s → 504 |
| D-SEC-03 | mTLS interno N/A (lab HTTP) | MICRO_FAILURES |
| D-OPS-01 | Budgets STRICT Win Docker ≠ Linux | MICRO_FAILURES |
| D-UX-WS | Workspace interno ralo / wall-of-text / toolbars | **pago** 2026-08-03 — goal-loop U0–U9 densify + smoke e2e |

## P3 — Higiene

| ID | Dívida | Status |
|----|--------|--------|
| D-DOC-01 | `summaries/current_iteration.summary.md` obsoleto | **pago** 2026-08-01 |
| D-DOC-02 | i18n `ticketsScopeNote` mentia (chat/IA “fora do MVP”) | **pago** 2026-08-01 |
| D-DOC-03 | TRACE / decision-log sem fatias chat/IA | **pago** 2026-08-01 |
| D-GIT-01 | Working tree com centenas de M por CRLF/noise | **mitigado**: `.gitattributes` `eol=lf`; limpeza seletiva sob demanda (não mass-checkout) |

## Aceito por design (não pagar agora)

- Stub LLM até chave OpenRouter no `.env` (ADR-NX-005).
- Neo4j adiado com decisão datada.
- Auth `dev` headers só teste.
- ~~Histórico IA local~~ — migrado para Conversation State server-side.

## Rodízio qualidade (Fase 3)

Ordem: notification → TI → KI → CX → WF → analytics → billing → core → web → AIG.

| Serviço | Data | Checklist | Notas |
|---------|------|-----------|-------|
| notification | 2026-08-01 | IDOR tenant inbox/unread; logs `service`+`runtime`; 401 actor; Big-O inbox cap 40 | D-NOTIF-01 sink ainda GAP |
| ticket-intelligence | 2026-08-01 | 401 sem auth; IDOR cross-tenant 404; logger → kit; list by tenant index | — |
| knowledge-intelligence | 2026-08-01 | stack C smoke + unit 34; tenant isolation; kit logger | D-KI-01 mitigado; D-KI-02 OCR mitigado (ADR-026) |
| customer-experience | 2026-08-01 | 401/422/IDOR account; X-Service; :memory: tests | — |
| workflow-engine | 2026-08-01 | 401; IDOR execution; X-Service | — |
| analytics | 2026-08-01 | 401 overview; X-Service; fix assert source demo_catalog* | logger → kit |
| billing | 2026-08-01 | 401; subscription IDOR tenant; X-Service | — |
| core-platform | 2026-08-01 | SanctumAuth 401/me; X-Service `core-platform` | — |
| web | 2026-08-01 | playwright e2e/security 43/43 | — |
| ai-gateway | 2026-08-01 | re-check npm test 16/16 | rooms Reverb mitigado ADR-027 |

## Ordem de pagamento restante

1. ~~P3 higiene~~ (feito)
2. ~~IA / Conversation State / SSE~~; ~~residual Reverb rooms~~ (ADR-027)
3. ~~Authz Super ABAC (fatia A)~~ — matrix perfis UI residual
4. Epic B → C → D → E (TECH_DEBT D-ROAD-*)
5. ~~KI OCR; Notification sink; D-OBS-UI~~ **mitigados** 2026-08-02 (ADR-024…026)
6. ~~Rodízio qualidade~~ **completo** 2026-08-01
