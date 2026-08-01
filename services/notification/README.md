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
| GET | `/api/v1/notifications/outbox` | Lista recente |
| POST | `/api/v1/chat/messages` | Chat tenant — body + enqueue push `chat_dm` (exige `X-Tenant-Id` + `X-User-Id`) |
| GET | `/api/v1/chat/messages?peer_user_id=` | Thread entre actor e peer |
| GET | `/api/v1/notifications/delivered/:outboxId` | Só com `ALLOW_TEST_ENDPOINTS=1` |

## Fluxo chat (teste de produto)

1. UI Alertas escolhe peer (membership ativa)
2. BFF resolve `user_id` via Core `/me`
3. Notification grava `chat_messages` + outbox `push` / `chat_dm:…`
4. Publisher Rabbit → sink log `delivered`

SSR: rejeita `url` no body. Sem fetch de metadata.
