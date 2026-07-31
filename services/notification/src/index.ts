import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';
import { OutboxStore } from './outbox.js';
import { RabbitBus, type NotificationMessage } from './rabbit.js';

const port = Number(process.env.PORT ?? 8010);
const service = process.env.SERVICE_NAME ?? 'notification';
const rabbitUrl = process.env.RABBITMQ_URL ?? '';
const databasePath = process.env.DATABASE_PATH ?? './data/notification.sqlite';
const allowTestEndpoints =
  process.env.ALLOW_TEST_ENDPOINTS === '1' || process.env.NODE_ENV !== 'production';

const ALLOWED_CHANNELS = new Set(['email', 'sms', 'push']);

const store = new OutboxStore(databasePath);
const bus = new RabbitBus(rabbitUrl);
const metrics = {
  enqueued: 0,
  published: 0,
  delivered: 0,
  publish_errors: 0,
};

const app = Fastify({ logger: true });

app.addHook('onRequest', async (req, reply) => {
  const incoming =
    (req.headers['x-correlation-id'] as string | undefined) ??
    (req.headers['x-request-id'] as string | undefined);
  (req as { correlationId?: string }).correlationId = incoming?.trim() || randomUUID();
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('X-Frame-Options', 'DENY');
  reply.header('Referrer-Policy', 'no-referrer');
  reply.header(
    'Content-Security-Policy',
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  );
});

app.addHook('onSend', async (req, reply, payload) => {
  reply.header('X-Correlation-Id', (req as { correlationId?: string }).correlationId ?? '');
  reply.header('X-Service', service);
  return payload;
});

app.get('/health', async () => ({
  status: 'ok',
  service,
  rabbitmq_configured: Boolean(rabbitUrl),
  rabbitmq_connected: bus.connected,
  outbox: store.countByStatus(),
}));

app.get('/up', async () => ({ status: 'up', service }));

app.get('/metrics', async () => ({
  ...metrics,
  outbox: store.countByStatus(),
  rabbitmq_connected: bus.connected,
}));

/** Outbox-first enqueue — 202 se persistiu; publisher em background. */
app.post('/api/v1/notifications/enqueue', async (request, reply) => {
  const body = request.body as { channel?: string; template?: string; url?: string };
  const channel = (body.channel ?? 'email').toLowerCase().trim();
  if (!ALLOWED_CHANNELS.has(channel)) {
    return reply.status(422).send({
      message: 'Invalid channel. Allowed: email, sms, push.',
      error: 'INVALID_CHANNEL',
    });
  }
  if (typeof body.url === 'string' && body.url.length > 0) {
    return reply.status(422).send({
      message: 'url is not accepted by this endpoint.',
      error: 'URL_NOT_ALLOWED',
    });
  }

  const idemKey = (request.headers['idempotency-key'] as string | undefined)?.trim() || null;
  const correlationId =
    (request as { correlationId?: string }).correlationId ?? randomUUID();

  if (idemKey) {
    const existing = store.findByIdempotency(idemKey);
    if (existing) {
      return reply.status(202).header('Idempotent-Replay', 'true').send({
        accepted: true,
        id: existing.id,
        channel: existing.channel,
        template: existing.template,
        status: existing.status,
        idempotency_key: idemKey,
      });
    }
  }

  const row = store.insertPending({
    channel,
    template: body.template ?? 'generic',
    correlationId,
    idempotencyKey: idemKey,
  });
  metrics.enqueued += 1;

  return reply.status(202).send({
    accepted: true,
    id: row.id,
    channel: row.channel,
    template: row.template,
    status: row.status,
    idempotency_key: idemKey,
  });
});

app.get('/api/v1/notifications/outbox', async (request, reply) => {
  const limitRaw = Number((request.query as { limit?: string }).limit ?? 40);
  const limit = Number.isFinite(limitRaw)
    ? Math.min(100, Math.max(1, Math.floor(limitRaw)))
    : 40;
  return reply.send({
    data: store.listRecent(limit),
    counts: store.countByStatus(),
    rabbitmq_connected: bus.connected,
  });
});

if (allowTestEndpoints) {
  app.get('/api/v1/notifications/delivered/:outboxId', async (request, reply) => {
    const { outboxId } = request.params as { outboxId: string };
    const hit = store.findDeliveredByOutboxId(outboxId);
    if (!hit) {
      return reply.status(404).send({ error: 'NOT_FOUND' });
    }
    return hit;
  });
}

async function publishLoop(): Promise<void> {
  for (;;) {
    try {
      if (rabbitUrl && !bus.connected) {
        await bus.connect();
      }
      if (!bus.connected) {
        await sleep(2000);
        continue;
      }
      const pending = store.listPending(20);
      for (const row of pending) {
        try {
          const msg: NotificationMessage = {
            outbox_id: row.id,
            channel: row.channel,
            template: row.template,
            correlation_id: row.correlation_id,
          };
          await bus.publish(msg);
          store.markPublished(row.id);
          metrics.published += 1;
        } catch (err) {
          metrics.publish_errors += 1;
          app.log.warn({ err, id: row.id }, 'publish deferred — will retry');
        }
      }
    } catch (err) {
      app.log.warn({ err }, 'publish loop tick failed');
    }
    await sleep(500);
  }
}

async function startConsumer(): Promise<void> {
  if (!rabbitUrl) return;
  await bus.connect();
  await bus.consume(async (msg) => {
    // sink log — sem SMTP no portfólio
    app.log.info(
      {
        outbox_id: msg.outbox_id,
        channel: msg.channel,
        template: msg.template,
        correlation_id: msg.correlation_id,
      },
      'notification delivered (log sink)',
    );
    store.recordDelivered({
      outboxId: msg.outbox_id,
      channel: msg.channel,
      template: msg.template,
      correlationId: msg.correlation_id,
    });
    metrics.delivered += 1;
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

app.addHook('onClose', async () => {
  await bus.close();
  store.close();
});

await app.listen({ port, host: '0.0.0.0' });
void startConsumer().catch((err) => app.log.error({ err }, 'consumer start failed'));
void publishLoop();
