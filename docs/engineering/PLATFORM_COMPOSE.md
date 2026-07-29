# Platform compose — satélites, DBs, obs, mensageria

## Subir

```bash
cd projects/nexus-one
cp .env.platform.example .env.platform
# Core (já existente):
#   cd services/core-platform && docker compose up -d
docker compose -f compose.platform.yaml --env-file .env.platform up -d --build

# Observability (Grafana :3001, Prometheus :9090, Loki :3100, Jaeger :16686)
docker compose -f compose.platform.yaml --env-file .env.platform --profile obs up -d
```

## Portas

| Serviço | Host |
|---------|------|
| ticket-intelligence | 8003 |
| billing | 8007 |
| analytics | 8008 |
| web | 3002 (host; container :3000) |
| notification | 8010 |
| postgres-ti / billing / analytics | 5433 / 5434 / 5435 |
| RabbitMQ / UI | 5672 / 15672 |
| Grafana / Prometheus / Loki / Jaeger | 3001 / 9090 / 3100 / 16686 |

Node imagens: **24** LTS (Context7). Next 16: Node ≥20.9.

## SSO introspect (satélites → Core)

Satélites entram na rede externa `core-platform_sail` e usam:

`CORE_INTROSPECT_URL=http://laravel.test/api/v1/me`

(`host.docker.internal:8001` costuma timeout no Docker Desktop Windows.)

Billing: `php8.5-pgsql` via apt (imagem Sail sem `docker-php-ext-install`).

## Auth modes

| Mode | Quando |
|------|--------|
| `dev` (default compose) | Local Windows — Core Sail às vezes trava (`artisan serve` STAT=D no bind mount). Aceita Bearer + `X-User-Id` / `X-Tenant-Id`. |
| `introspect` | SSO real — satélites na rede `core-platform_sail`, `CORE_INTROSPECT_URL=http://laravel.test/api/v1/me`. |

```bash
NEXUS_AUTH_MODE=introspect docker compose -f compose.platform.yaml up -d ticket-intelligence billing analytics
```

## Neo4j

Adiado — ver decision-log (DOM-KI quando embeddings/grafo forem fatia).
