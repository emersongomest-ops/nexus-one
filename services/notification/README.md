# Notification — outbox + RabbitMQ (DOM notification)

| Campo | Valor |
|-------|-------|
| Porta | `8010` |
| Stack | Node 24 · Fastify · better-sqlite3 outbox · amqplib |
| Broker | RabbitMQ (`RABBITMQ_URL`) |

## Endpoints

| Método | Path | Notas |
|--------|------|-------|
| GET | `/health` `/up` `/metrics` | RNF-NX-005 |
| POST | `/api/v1/notifications/enqueue` | Outbox-first → 202; channels `email\|sms\|push` |
| GET | `/api/v1/notifications/delivered/:outboxId` | Só com `ALLOW_TEST_ENDPOINTS=1` |

## Fluxo

1. Persistência outbox (`pending`) + Idempotency-Key
2. Publisher loop → exchange `nexus.notifications` / queue `nexus.notifications`
3. Consumer → log sink + tabela `delivered` (sem SMTP no portfólio)

SSR: rejeita `url` no body. Sem fetch de metadata.
