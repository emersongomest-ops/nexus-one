# Platform compose — stack único do portfólio (Core + satélites)

## Subir

```bash
cd projects/nexus-one

# Se o Sail antigo ainda estiver no ar (libera :8001 / :3307):
cd services/core-platform && docker compose down && cd ../..

cp .env.platform.example .env.platform
docker compose -f compose.platform.yaml --env-file .env.platform up -d --build

# Observability
docker compose -f compose.platform.yaml --env-file .env.platform --profile obs up -d
```

Um único projeto Compose (`nexus-platform`). Core **não** usa `services/core-platform/compose.yaml` no fluxo do portfólio (Sail legado só debug isolado).

## Portas

| Serviço | Host |
|---------|------|
| **core** | **8001** |
| mysql-core / redis-core | 3307 / 6380 |
| customer-experience | 8002 |
| ticket-intelligence | 8003 |
| knowledge-intelligence | 8004 |
| ai-gateway | 8005 |
| workflow-engine | 8006 |
| billing | 8007 |
| analytics | 8008 |
| web | 3002 (host; container :3000) |
| notification | 8010 |
| postgres-ti / billing / analytics | 5433 / 5434 / 5435 |
| RabbitMQ / UI | 5672 / 15672 |
| Grafana / Prometheus / Loki / Jaeger | 3001 / 9090 / 3100 / 16686 |

Node imagens: **24** LTS. Next 16: Node ≥20.9.

## SSO introspect (default)

Na mesma rede `nexus`:

`CORE_INTROSPECT_URL=http://core:8001/api/v1/me`

| Mode | Quando |
|------|--------|
| `introspect` (**default**) | SSO real: Bearer Sanctum + `X-Tenant-Id` → Core `/api/v1/me`. **Sem** `X-User-Id`. |
| `dev` | Override local rápido. Bearer + `X-User-Id` / `X-Tenant-Id`. |

```bash
# default já é introspect
docker compose -f compose.platform.yaml --env-file .env.platform up -d

# só se precisar headers de desenvolvimento:
NEXUS_AUTH_MODE=dev docker compose -f compose.platform.yaml up -d
```

Billing: `php8.5-pgsql` via apt. Core: `Dockerfile.platform` + **nginx/php-fpm** (sem bind mount — evita `artisan` STAT=D no Docker Desktop Windows).

## Neo4j

Adiado — decision-log (DOM-KI).
