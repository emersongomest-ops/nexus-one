# OBSERVABILITY_GUIDE — Nexus One

Stack alvo: **microsserviços independentes** (Laravel **ou** Node) + **Next.js**, **DB por serviço** (ADR-NX-008).  
Norma: **RNF-NX-005**.

## Perguntas que o sistema deve responder

### Produto / IA
- Quanto custa responder uma pergunta?
- Quanto custa um ticket?
- Quantos tokens / chunks?
- Qual embedding / modelo / cache / provider?
- Qual latência por etapa do pipeline?

### Plataforma (polyglot)
- Qual serviço falhou na cadeia (Core → TI → Billing → …)?
- Qual `correlation_id` amarra logs/traces/métricas?
- Qual tenant e qual `request_id` de consumo (RN-BILL-002)?
- Qual p95 por rota e lag de fila por serviço?

## Contrato mínimo de telemetria

Todo request (HTTP ou job):

| Campo | Exemplo |
|-------|---------|
| `correlation_id` | UUID v4 |
| `request_id` | op. de uso/IA |
| `tenant_id` | ULID |
| `service` | `ticket-intelligence` |
| `duration_ms` | int |

Todo request IA: `request_id`, tenant, etapas, custos estimados, cache hit/miss.

## Por runtime

| Runtime | Logs | Metrics | Trace | Local debug |
|---------|------|---------|-------|-------------|
| Laravel | Monolog JSON + context | Prometheus exporter / OTel | OTel PHP | Telescope (dev) |
| Node | pino JSON | OTel / prom-client | OTel JS | debug controlado |
| Next | edge/server logs sem PII | Web vitals + BFF timings | OTel browser opcional | — |

## Rastreabilidade de engenharia

`TRACEABILITY.md`: RF/RNF/RN → ADR → Task → Commit → Teste.

Sem linha de TRACEABILITY, fatia de serviço **não** fecha.

## Anti-padrões

- Ler DB do Core a partir de Analytics/TI “só para live KPI”.
- Logar Bearer token.
- Serviço sem `/health` ou `/up`.
- Evento de domínio sem `correlation_id` / `tenant_id`.
