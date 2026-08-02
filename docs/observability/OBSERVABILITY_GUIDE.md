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
| `runtime` | `node` \| `php` |
| `duration_ms` | int |
| `route` / `status` | path + HTTP status |

Todo request IA: `request_id`, tenant, etapas, custos estimados, cache hit/miss.

**Node (obrigatório):** `createLogger(service)` de `@nexus-one/satellite-kit` com `base: { service, runtime: 'node' }`. Proibido logger local duplicado. Header `X-Service` em toda resposta.

**Laravel:** Monolog context `service=core|billing` + `correlation_id` (middleware).

## Superfície no produto (ADR-NX-024)

Aba **Diagnóstico** lista links lab (Grafana :3001, Prometheus :9090, Loki :3100, Jaeger :16686).  
Override: `NEXT_PUBLIC_OBS_*_URL`. Subir stack: `compose --profile obs`.

## Loki / Grafana — queries por serviço

Label **`service`** é obrigatória no pipeline (Promtail/OTel → Loki).

```logql
# Erros de um satélite
{service="ai-gateway"} |= "error"

# Latência via campo JSON
{service="ticket-intelligence"} | json | duration_ms > 500

# Cadeia por correlation_id
{service=~".+"} | json | correlation_id="CORR-UUID"

# Comparar satélites
sum by (service) (rate({job="nexus"}[5m]))
```

Painel sugerido: uma row por serviço (`notification`, `ticket-intelligence`, `ai-gateway`, `analytics`, `customer-experience`, `knowledge-intelligence`, `workflow-engine`, `core`, `billing`).

## Por runtime

| Runtime | Logs | Metrics | Trace | Local debug |
|---------|------|---------|-------|-------------|
| Laravel | Monolog JSON + context `service` | Prometheus exporter / OTel | OTel PHP | Telescope (dev) |
| Node | pino via satellite-kit | OTel / prom-client | OTel JS | debug controlado |
| Next | edge/server logs sem PII | Web vitals + BFF timings | OTel browser opcional | — |

## Rastreabilidade de engenharia

`TRACEABILITY.md`: RF/RNF/RN → ADR → Task → Commit → Teste.

Sem linha de TRACEABILITY, fatia de serviço **não** fecha.

## Anti-padrões

- Ler DB do Core a partir de Analytics/TI “só para live KPI”.
- Logar Bearer token / PII (email em claro em path quente).
- Serviço sem `/health` ou `/up`.
- Evento de domínio sem `correlation_id` / `tenant_id`.
- Stream Loki sem label `service`.
