# RNF-NX-005 — Observabilidade, rastreabilidade e monitoramento

## Objetivo

Com serviços independentes (ADR-NX-008) e vários bancos, **sem** telemetria forte o sistema vira caixa-preta. Todo serviço (Laravel ou Node) e o `web` cumprem este RNF.

## Gates de aceite (por serviço)

### O1 — Correlação cross-service

| Campo | Obrigatório | Notas |
|-------|-------------|--------|
| `correlation_id` | sim | propaga em HTTP/events; gera na borda se ausente |
| `request_id` | sim (IA/billing/uso) | RN-BILL-002; único por operação de consumo |
| `tenant_id` | sim em path tenant-scoped | nunca só no body sem validar membership/token |
| `service` | sim | nome do serviço (`config` / env) |

### O2 — Logs estruturados

- JSON (ou equivalente indexável): level, message, correlation_id, tenant_id, user_id (se houver), duration_ms.
- **Proibido** logar segredo, token Sanctum, password, PII além do necessário (RN-SEC / DataClassification).
- Laravel: canal stack + Telescope **não** substitui log de produto em produção.
- Node: logger tipado (pino/winston) com os mesmos campos.

### O3 — Métricas

- RED: rate, errors, duration (p50/p95) por rota gRPC/HTTP.
- Filas: depth, lag, fail count.
- Negócio mínimo: contadores alinhados a RN do domínio (ex.: `ticket.sla_breached`, `billing.usage_recorded`).

### O4 — Traces

- OpenTelemetry (ou equivalente) com span por request HTTP e por job/listener.
- Propagação W3C Trace Context entre serviços.

### O5 — Rastreabilidade de engenharia

- Linha em `docs/engineering/TRACEABILITY.md`: RN/RNF → ADR → commit → teste.
- BDD em `docs/bdd/` quando houver comportamento de produto.
- Health: `GET /up` (Laravel) ou `/health` (Node) + readiness se houver DB/fila.

### O6 — Monitoramento / alerta

- Dashboard por serviço (erro 5xx, p95, fila).
- Alerta em SLA breach (RN-TI-001) e em falha de mail/queue crítica.
- Custo IA: tokens + latency + provider (OBSERVABILITY_GUIDE).

## Verificação

- Checklist de PR de serviço novo inclui O1–O5.
- Smoke: um request atravessa web → Core → outro serviço com o **mesmo** `correlation_id` nos logs.

## Referências

- ADR-NX-004, ADR-NX-008
- `docs/observability/OBSERVABILITY_GUIDE.md`
- RN-WF-002, RN-BILL-002, RN-TI-001
