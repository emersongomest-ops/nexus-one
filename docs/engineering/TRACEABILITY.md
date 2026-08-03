# TRACEABILITY — Nexus One

```
RF/RNF/RN → ADR → TASK → Commit → Teste → Doc/Summary
```

| RF/RNF/RN | ADR | Task | Commit | Status |
|-----------|-----|------|--------|--------|
| RF-NX-001 | ADR-NX-001..005 | TASK-NX-001 | `c59668e` | scaffolding docs |
| RF-NX-002 | ADR-NX-006 | TASK-NX-002 | `46cce9d` | aceito (Reverb :8080 ok) |
| RF-NX-003 | ADR-NX-006 | TASK-NX-006/007 | `b5f7f16` `872b393` | login+workspace+Echo; tenant via membership |
| RF-NX-004 | ADR-NX-002 | TASK-NX-005/006 | `6ddd5ed` `b5f7f16` | membership + Sanctum + default_tenant_id |
| RN-BILL-001 | ADR-NX-001 | — | — | vigente |
| RN-AUTH-001 | ADR-NX-002 | TASK-NX-006 | `6ddd5ed` `b5f7f16` | Sanctum + tenants no login |
| RN-AUTH-001 | ADR-NX-002 | password-reset | 08dfd4c | forgot/reset API + web `/reset-password` |
| RN-AUTH-001 | ADR-NX-002 | debug-reset-url | `df5f05f` | `debug_reset_url` só local/testing + mailer log|array |
| RN-AUTH-001 | ADR-NX-002 | logout | `1b08a0c` | `POST /api/v1/auth/logout` revoga token Sanctum |
| RN-AUTH-001 | ADR-NX-002 | auth-throttle-ui | `6301eee` | Feature 429 no token + i18n login/forgot |
| RN-AUTH-001 | ADR-NX-002 | reset-error-i18n | `b537154` | reset-password: 429 + INVALID_RESET_TOKEN |
| RN-BILL-001 | ADR-NX-001 | analytics-provider | `a7c4b16` | `AnalyticsOverviewProvider` + demo catalog; money minor units |
| RN-SEC-001 | ADR-NX-003 | — | — | vigente |
| RN-AI-002 | ADR-NX-005 | — | — | vigente |
| RN-RT-001 | ADR-NX-006 | — | `46cce9d` | vigente (channels stub) |
| RN-RT-002 | ADR-NX-002 | TASK-NX-005/006 | `6ddd5ed` | membership + auth:sanctum rooms |
| RN-CORE-005 | ADR-NX-002 | TASK-NX-005 | `6ddd5ed` `b5f7f16` | membership em API / login |
| RN-BILL-001 | ADR-NX-001 | TASK-NX-004 | `c1ad0bc` | Money VO + testes |
| RN-SEC-001 | ADR-NX-003 | TASK-NX-004 | `c1ad0bc` | DataClassification enum |
| RNF-NX-001 | ADR-NX-004 | TASK-NX-004 | `c1ad0bc` | EnsureTenantContext + /api/v1/context |
| RN-AUTH-001 / RN-CORE-005 | ADR-NX-002 | solid-actions | `9ec88d0` | Factories+seeder; Issue/Revoke Actions; thin controllers |
| RN-SEC-001 | ADR-NX-003 | encrypted-notes | `9ec88d0` | `notes_internal` cast encrypted + TenantPolicy |
| RN-AUTH-001 | ADR-NX-002 | async-reset | `9ec88d0` | QueuedResetPasswordNotification (ShouldQueue) |
| RN-CORE-001 | ADR-NX-002 | observer | `bdf8039` | UserObserver only (Laravel Eloquent) |
| RNF-NX-QA | — | playwright-bdd | `0ecf3ae` `eed43e9` `9ec88d0` | e2e auth+privacy; docs/bdd + TESTING_GUIDE |
| RNF-NX-004 | ADR-NX-007 | laravel-native-ports | `bdf8039` | Events/Listeners audit; AuthTokenResource; SOAP skeleton |
| ADR-NX-007 | — | transport-ports | `bdf8039` | REST + SOAP adapters; Actions neutras |
| ADR-NX-008 / RNF-NX-005 | — | polyglot-observability | `0a95b16` | Laravel\|Node; DB/serviço; OTel/TRACE/monitor |
| RN-CORE-005 / RF-NX-004 | ADR-NX-002 | membership-crud | `92bec3b` | list/invite/update/revoke; manageMembers Policy |
| RN-BILL-001 / RN-BILL-002 | ADR-NX-001 | billing-plans | `8ded98b` | plans + subscription + usage request_id |
| RN-TI-001 | ADR-NX-008 | ticket-intelligence-node | `0e0cbdd` | extraiu p/ Node :8003; Core sem tickets |
| RN-BILL-001 / RN-BILL-002 / RN-AUTH-001 | ADR-NX-008 | billing-sso-extract | `ddfa7ea` | billing :8007 Laravel; SSO Bearer; Core `/me`+role |
| RN-AN-001 / RN-AN-002 / RN-AUTH-001 | ADR-NX-008 | analytics-node-extract | `2a34030` | analytics :8008 Node; Core sem overview |
| RNF-NX-005 / RN-AUTH-001 | ADR-NX-008 | sso-correlation-web | `70e4bbe` | Core AppendCorrelationId; web multi-base; smoke script |
| RN-RT-001 / RN-RT-002 | ADR-NX-006 | ticket-rooms | `23f81de` | channel ticket ownership + ops broadcast |




| DOM-AN | — | analytics-live | `23f81de` | overview.live open_tickets + has_subscription |
| RNF-NX-005 / security | — | vuln-suite | `96b05af` | Playwright security + headers + allowlist |
| RNF-NX-004 / perf | — | micro-perf | `0aff462` | load suite + IntrospectGate + php-fpm |
| ADR-NX-008 §5 | — | introspect-default | `439f2d9` | `NEXUS_AUTH_MODE=introspect` compose default |
| dual-write / notif | — | notification-outbox | `2c31dc7` | SQLite outbox + Rabbit publish/consume |
| contracts | — | zod-json-schema | `7da9438` | `packages/contracts` + e2e/contracts (Pact GAP) |
| DOM-AIG / ADR-NX-005 | — | ai-gateway-runtime | `2f8a823` | stub provider + compose :8005 |
| DOM-CX | — | cx-runtime | `a6bff3d` | journeys/summary :8002 |
| DOM-WF | — | wf-runtime | `0726a59` | rules/executions :8006 |
| DOM-KI | — | ki-runtime-memory | `e93abdb` | search in-memory; Neo4j adiado |
| DOM-CHAT / Notification | — | chat-presence-audiences | `58c3996` | DM + broadcast + presença + badge FAB |
| DOM-AIG / web | — | ai-chat-panel | `3ae8611` `28efc20` | assist ChatGPT-like + search + rename |
| RNF-NX-004 G4 | — | tech-debt-inventory | (este commit) | `docs/engineering/TECH_DEBT.md` + P3 higiene |
| DOM-AIG / ADR-NX-005 | — | conversation-state | `3086b7c` | SQLite conversations + BFF + migrate localStorage |
| DOM-AIG / ADR-NX-005 | — | ai-sse-stream | (este commit) | SSE completions/stream; rooms Reverb residual |
| RN-TI-005 / D-ROAD-C | ADR-NX-043 | gmud-entity-kanban-numbers | (pendente OK commit) | TK/KB/GM; boards; GMUD entity; Core Teams/Groups; web BFF+panels; BDD+e2e |

## Fonte de verdade UX/e2e (Auditoria Rodada 2 — UX-07)

Para features cobertas por Playwright sem cenário histórico neste arquivo:
`docs/bdd/*.feature` + `services/web/e2e/*.spec.ts` são a trilha normativa.
Novos e2e devem ganhar `.feature` na mesma fatia (TESTING_GUIDE).

| Área | BDD | E2E |
|------|-----|-----|
| Accounts CRM | `accounts-crm.feature` | `accounts-crm.spec.ts` |
| Agent Hub | `agent-hub.feature` | smoke labels / ADR-042 |
| Notification outbox | `notification-outbox.feature` | `notification-outbox.spec.ts` |
| SSO analytics | `sso-analytics.feature` | `sso-analytics.spec.ts` / `sso-introspect.spec.ts` |
| Workspace services | `workspace-services.feature` | `workspace-services.spec.ts` |
| GMUD / Kanban | `gmud-entity-kanban.feature` | `gmud-entity-kanban.spec.ts` |

