import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';

const port = Number(process.env.PORT ?? 8010);
const service = process.env.SERVICE_NAME ?? 'notification';
const rabbitUrl = process.env.RABBITMQ_URL ?? '';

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
}));

app.get('/up', async () => ({ status: 'up', service }));

const ALLOWED_CHANNELS = new Set(['email', 'sms', 'push']);

/** In-memory idempotency (skeleton) — evita retry storm duplicar enqueue. */
const idempotencyCache = new Map<string, { body: unknown; expiresAt: number }>();
const IDEMPOTENCY_TTL_MS = 60_000;

/** Skeleton — publish path arrives with Rabbit consumer (RN notification TBD). */
app.post('/api/v1/notifications/enqueue', async (request, reply) => {
  const body = request.body as { channel?: string; template?: string; url?: string };
  const channel = (body.channel ?? 'email').toLowerCase().trim();
  if (!ALLOWED_CHANNELS.has(channel)) {
    return reply.status(422).send({
      message: 'Invalid channel. Allowed: email, sms, push.',
      error: 'INVALID_CHANNEL',
    });
  }
  // SSRF guard: skeleton never fetches caller-supplied URLs.
  if (typeof body.url === 'string' && body.url.length > 0) {
    return reply.status(422).send({
      message: 'url is not accepted by this endpoint.',
      error: 'URL_NOT_ALLOWED',
    });
  }

  const idemKey = (request.headers['idempotency-key'] as string | undefined)?.trim();
  const now = Date.now();
  if (idemKey) {
    const hit = idempotencyCache.get(idemKey);
    if (hit && hit.expiresAt > now) {
      return reply.status(202).header('Idempotent-Replay', 'true').send(hit.body);
    }
  }

  const payload = {
    accepted: true,
    channel,
    template: body.template ?? 'generic',
    note: 'Skeleton: wire RabbitMQ consumer next',
    idempotency_key: idemKey ?? null,
  };
  if (idemKey) {
    idempotencyCache.set(idemKey, { body: payload, expiresAt: now + IDEMPOTENCY_TTL_MS });
  }
  return reply.status(202).send(payload);
});

await app.listen({ port, host: '0.0.0.0' });
