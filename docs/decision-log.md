# Decision log — Nexus One

| Data | Contexto | Decisão | Regra |
|------|----------|---------|-------|
| 2026-07-28 | Produto | Nexus One Platform enterprise multi-tenant RN-driven | Este repositório |
| 2026-07-28 | Local do tooling de agentes | Exclusivo em `projects/nexus-one`; **não commit** `agents/` + `agent-runtime/` | `.gitignore` |
| 2026-07-28 | Money | Inteiros + currency | ADR-NX-001 |
| 2026-07-28 | Authz | ABAC | ADR-NX-002 |
| 2026-07-28 | Dados | Classificação 4 níveis | ADR-NX-003 |
| 2026-07-28 | Deploy shape | Core modular + microsserviços por capacidade | ADR-NX-004 |
| 2026-07-28 | LLM | Só via AI Gateway | ADR-NX-005 |
| 2026-07-28 | Stack | Laravel 13 + PHP 8.5 + Sail/Telescope + Next + Reverb rooms | ADR-NX-006 |
| 2026-07-28 | PHP | Exigir **^8.5** no composer + Sail runtime 8.5 (não 8.3) | `core-platform/composer.json` + `compose.yaml` |
| 2026-07-28 | Layout | `services/*` com docs individuais por microsserviço | monorepo serviços |
| 2026-07-29 | Transporte | REST + SOAP via ports; Actions neutras (ADR-NX-007) | ADR-NX-007 |
| 2026-07-29 | Laravel-nativo | Events/Listeners audit; JsonResource; sem helper/job tabela | remodel SOLID |
| 2026-07-29 | Fronteira serviços | Ticket/Billing/Analytics **não** ficam no Core; extrair p/ serviços donos (ADR-NX-004) | debt pós-seed |
| 2026-07-29 | Polyglot | Serviços independentes Laravel **ou** Node; Next front; DB por serviço; OTel/logs/TRACE (ADR-NX-008, RNF-NX-005) | definição de sistema |
| 2026-07-29 | DOM-TI stack | `ticket-intelligence` = **Node (TS)** Fastify + DB próprio; tickets removidos do Core | ADR-NX-008 + escolha usuário |
| 2026-07-29 | SSO produto | Um login (Core); satélites só introspect do mesmo Bearer — sem login por serviço | ADR-NX-008 §5 / UX |
| 2026-07-29 | DOM-BILL stack | `billing` = Laravel 13 + DB próprio; SSO via Core `/api/v1/me` (+ role) | ADR-NX-008 |
| 2026-07-29 | DOM-AN stack | `analytics` = **Node (TS)** :8008; overview fora do Core; live via peers | ADR-NX-008 |
| 2026-07-29 | Platform compose | `compose.platform.yaml` — satélites + PG×3 + Rabbit + obs profile; Node 24 LTS | Context7 + RNF-NX-005 |
| 2026-07-29 | Core no mesmo compose | Portfólio: Core+MySQL+Redis entram em `compose.platform.yaml` (rede `nexus`); Sail isolado só debug | pedido usuário — um `up` |
| 2026-07-29 | Neo4j | **Adiado** até fatia DOM-KI (vector/grafo); não bloqueia plataforma | custo ops |
| 2026-07-29 | PHP runtime | Core/Billing: **nginx + php-fpm** (não `artisan serve`) p/ concorrência sob carga | MICRO_PERF / RNF-NX-004 |
| 2026-07-29 | Introspect | Cache TTL + circuit breaker nos satélites Node (anti cascade) | MICRO_PERF cat.1/10 |
| 2026-07-29 | APP_KEY lab | Defaults compose com 32 bytes válidos (aes-256); ver `.env.platform.example` | fix php-fpm |
| 2026-07-29 | Auth default | `NEXUS_AUTH_MODE=introspect` no compose platform (dev só override) | ADR-NX-008 §5 |
| 2026-07-29 | Notification | Outbox SQLite + Rabbit publish/consume (log sink); dual-write parcial | MICRO_PERF GAP |
| 2026-07-29 | Scaffold CX/KI/AIG/WF | **docs-only** — fora do compose até RF; sem nanoservice vazio | ADR-NX-008 |
| 2026-07-29 | Contratos | JSON Schema + Zod em `packages/contracts` (Pact formal ainda GAP) | MICRO_PERF |
| 2026-07-30 | CX/KI/AIG/WF runtime | Node Fastify mínimo + `packages/satellite-kit`; AIG stub (ADR-NX-005); KI sem Neo4j | pedido usuário |
| 2026-08-01 | Chat interno | DM + broadcast (tenant/role/system) via Notification; presença; badge; FAB web | pedido usuário |
| 2026-08-01 | AI assist UX | Painel estilo ChatGPT; histórico localStorage; modos registry; rename/auto-title | pedido usuário |
| 2026-08-01 | Dívida técnica | Inventário vivo `docs/engineering/TECH_DEBT.md`; fatia P3 higiene | inventário |
| 2026-08-01 | AI provider | OpenRouter via `OPENROUTER_API_KEY` no .env; fallback stub sem chave | ADR-NX-005 |
| 2026-08-01 | Conversation State | Histórico IA no AI Gateway (SQLite); UI deixa de usar localStorage como fonte da verdade | ADR-NX-005 / D-AIG-02 |
| 2026-08-01 | AI streaming | SSE HTTP `completions/stream`; Reverb rooms residual | ADR-NX-005 / D-AIG-03 |
| 2026-08-01 | DOM-KI | Knowledge Base = **agente** (retrieve/citations), não CRUD; ADR-NX-009 | ADR-NX-009 / D-KI-01 |
| 2026-08-01 | AIG↔KI | Completions usam `POST /knowledge/retrieve` (não GET /search) | ADR-NX-009 |
| 2026-08-01 | KI embeddings | `embedTextStub` 64-d no publish; retrieve mode `hybrid_embed_stub` (cosine) | ADR-NX-009 / D-KI-01 |
| 2026-08-01 | KI graph stub | `MemoryRelationshipGraph` no publish; boost 1-hop; mode `hybrid_embed_graph_stub` | ADR-NX-009 / D-KI-01 |
| 2026-08-01 | KI context | `POST /knowledge/context` + `buildContextPack`; AIG usa context_pack | ADR-NX-009 |
| 2026-08-01 | KI UI agente | KnowledgePanel ask/cite + BFF `/api/knowledge/context` | ADR-NX-009 |
| 2026-08-01 | KI Neo4j | `neo4j-driver` + `NEO4J_URI` opt-in; fallback memory; compose profile | ADR-NX-009 / D-KI-01 |
| 2026-08-01 | KI embed provider | OpenRouter `/embeddings` se chave; fail-open stub 64-d | ADR-NX-009 / D-KI-01 |
| 2026-08-01 | KI office parsers | PDF (pdfjs) + DOCX (mammoth) + XLSX (OOXML/fflate); magic bytes | D-KI-02 |
| 2026-08-01 | KI stack C | Neo4j grafo + pgvector; `KI_STRICT_STACK` fail-closed; ADR-NX-010 | RN bloqueante |
| 2026-08-01 | KI stack C smoke | publish→restart→retrieve verde; PG lab `:5440` (evita TI `:5433`); `D-KI-01` mitigado | ADR-NX-010 |
| 2026-08-01 | Authz Super | `platform.super` ABAC; isolamento tenant; tetos Admin/Owner; ADR-NX-011 | RN-AUTH-002..005 |
| 2026-08-02 | Planos seats | `max_seats`+`features` no Billing; Core bloqueia include além do limite; ADR-NX-012 | RN-BILL-003 |
| 2026-08-02 | TI 1ª resposta | `first_response_at` + evaluate overdue + dashboard; ADR-NX-013 | RN-TI-003/004 |
| 2026-08-02 | TI kanban/GMUD | status `gmud` + board Lista/Kanban; ADR-NX-014 | RN-TI-005 |
| 2026-08-02 | TI team/area | `team`+`area` no ticket + filtros UI; ADR-NX-015 | RN-TI-006 |
| 2026-08-02 | Shell avatar | UserMenu Conta+Sair; ADR-NX-016 | D-ROAD-D |
| 2026-08-02 | Tema misto | chrome escuro + conteúdo claro; ADR-NX-017 | D-ROAD-D |
| 2026-08-02 | Cotações footer | catálogo lab USD/EUR→BRL; ADR-NX-018 | D-ROAD-D |
| 2026-08-02 | KI lista docs | GET documents + UI catálogo; ADR-NX-019 | D-ROAD-D mitigado |
| 2026-08-02 | Money path audit | float forbid + matriz; ADR-NX-020 | D-ROAD-E parcial E1 |
| 2026-08-02 | Classif + crypto | KI retrieve gate + support_pin; ADR-NX-021 | D-ROAD-E E2 |
| 2026-08-02 | Consent server | privacy_consents + banner sync; ADR-NX-022 | D-ROAD-E E3 |
| 2026-08-02 | DSAR export/erase | Core snapshot + anonimize; ADR-NX-023 | D-ROAD-E mitigado |
| 2026-08-02 | OBS UI | links Grafana/Prom/Loki/Jaeger no Diagnóstico; ADR-NX-024 | D-OBS-UI mitigado |
| 2026-08-02 | Notif sink | JSONL + webhook env + modal Alertas; ADR-NX-025 | D-NOTIF-01 mitigado |
| 2026-08-02 | KI OCR | tesseract.js por+eng no Knowledge; ADR-NX-026 | D-KI-02 mitigado |
| 2026-08-02 | AIG Reverb | conversation.ai via Core bridge; SSE+Echo; ADR-NX-027 | D-AIG-03 mitigado |
| 2026-08-02 | Chat DM sync | private user room + Core bridge; ADR-NX-028 | D-CHAT-01 mitigado |
| 2026-08-02 | DSAR fan-out | Core→notification+AIG internal erasure; ADR-NX-029 | erase multi-svc parcial |
| 2026-08-02 | FX live | BFF AwesomeAPI allowlist + fail-open lab; ADR-NX-030 | FX residual mitigado |
| 2026-08-02 | WF no-code | rule CRUD SE/ENTÃO allowlisted + UI builder; ADR-NX-031 | D-WF-NOCODE mitigado |
| 2026-08-02 | AIG guardrails | moderation + tools allowlist + eval/hallucination; ADR-NX-032 | D-AIG-04 mitigado |
| 2026-08-02 | DSAR TI/KI/CX | TI redact + CX email scrub + KI confirm; ADR-NX-033 | erase multi-svc fechado |
| 2026-08-02 | WF SQLite+canvas | persist rules + canvas SE→ENTÃO RO; ADR-NX-034 | D-WF-NOCODE residual mitigado |
| 2026-08-02 | AIG buffer+tools | stream gated pré-token + OpenRouter tools allowlist; ADR-NX-035 | D-AIG-04 residual mitigado |
| 2026-08-02 | Chat tags | audience=tag + membership tags allowlist; ADR-NX-036 | D-CHAT-02 mitigado |
| 2026-08-02 | Encrypt amplo | inventário + consent IP/UA encrypted; ADR-NX-037 | D-ROAD-E encrypt parcial |
| 2026-08-02 | WF canvas DnD | reorder SE/ENTÃO via HTML5 DnD + PATCH; ADR-NX-038 | D-WF-NOCODE drag mitigado |
| 2026-08-02 | AIG classifier+loop | feature risk score + 2-round tool loop stream/POST; ADR-NX-039 | D-AIG-04 residual mitigado |
| 2026-08-02 | Billing seat sync | Core mirror + push pós-subscribe; ADR-NX-040 | D-ROAD-B HTTP sync mitigado |
| 2026-08-02 | Notif email HTTP | HttpEmailSink allowlist + templates; ADR-NX-041 | D-NOTIF-01 email residual mitigado |
| 2026-08-03 | GMUD entity + work Kanban + TK/KB/GM | Sequence allocator; boards≠ticket status; ADR-NX-043 supersede parcial ADR-014 | ADR-NX-043 / D-ROAD-C |






