# Business rules — índice Nexus One

Metas: **500+ RN**. Cada RN em `docs/business/` ou arquivo por domínio com ID estável.

## Seeds

| ID | Título | Domínio |
|----|--------|---------|
| RN-CORE-001 | Mutação → evento + audit | CORE |
| RN-CORE-002 | Feature flag default deny premium | CORE |
| RN-CX-001 | Health score fora do front | CX |
| RN-CX-002 | Lead score versionado | CX |
| RN-TI-001 | SLA breach → evento + workflow | TI |
| RN-TI-002 | Sugestão resposta com citations | TI |
| RN-TI-003 | SLA = 1ª resposta (agente ≠ criador); overdue auto-breach | TI |
| RN-TI-004 | Dashboard tickets: open / awaiting / at_risk / breached | TI |
| RN-TI-005 | GMUD entidade + work Kanban + números TK/KB/GM (status `gmud` legado) | TI |
| RN-TI-006 | Ticket com team/area filtráveis | TI |



| RN-KI-001 | Só aprovado/não expirado no índice | KI |
| RN-KI-002 | Retriever respeita permissão+classificação | KI |
| RN-WF-001 | Ações workflow idempotentes/compensáveis | WF |
| RN-WF-002 | Execução com correlation_id + audit | WF |
| RN-BILL-001 | Money inteiro + currency | BILL |
| RN-BILL-002 | Tokens ligados a request_id | BILL |
| RN-AN-001 | Métricas IA com custo | AN |
| RN-AN-002 | Projeções versionadas | AN |
| RN-AI-001 | IA não responde sem playbook/política aplicável quando domínio exigir | AI |
| RN-AI-002 | Todo LLM via AI Gateway | AI |
| RN-SEC-001 | Classificação governa exposição a logs/IA/export | SEC |
| RN-AUTH-001 | ABAC deny-by-default | AUTH |
| RN-AUTH-002 | Acesso a ambiente: Super OU membership ativa; senão 403 | AUTH |
| RN-AUTH-003 | Lista de ambientes: membership; Super pode listar todos | AUTH |
| RN-AUTH-004 | Teto Admin≤admin, Owner≤owner; só Super promove Super | AUTH |
| RN-AUTH-005 | Diagnóstico/probes: Super OU grant platform.diagnostics | AUTH |
| RN-BILL-003 | Plano define max_seats; include bloqueia além do limite | BILL/AUTH |
| RN-BILL-004 | Features do plano são dados de produto (JSON); money int | BILL |
| RN-FE-001 | Front sem regra de negócio de domínio | FE |
| RN-FE-002 | Transições de UI suaves | FE |
| RN-RT-001 | Channels/rooms sempre prefixados por tenant_id | CORE/RT |
| RN-RT-002 | Presence em ticket exige membership autenticada | TI/RT |
| RN-CORE-003 | Telescope só habilitado fora de production sem gate explícito | CORE |
| RN-CORE-004 | Money VO inteiro compartilhado no Core antes do Billing split | CORE/BILL |
| RN-CORE-005 | Mutação/room tenant-scoped exige membership ativa no tenant | CORE/AUTH |

Novas RNs: incrementar ID por domínio; ligar em TRACEABILITY.
