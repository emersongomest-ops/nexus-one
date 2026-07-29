import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';

const port = Number(process.env.PORT ?? 8010);
const service = process.env.SERVICE_NAME ?? 'notification';
const rabbitUrl = process.env.RABBITMQ_URL ?? '';

const app = Fastify({ logger: true });

app.addHook('onRequest', async (req) => {
  const incoming =
    (req.headers['x-correlation-id'] as string | undefined) ??
    (req.headers['x-request-id'] as string | undefined);
  (req as { correlationId?: string }).correlationId = incoming?.trim() || randomUUID();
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

/** Skeleton — publish path arrives with Rabbit consumer (RN notification TBD). */
app.post('/api/v1/notifications/enqueue', async (request, reply) => {
  const body = request.body as { channel?: string; template?: string };
  return reply.status(202).send({
    accepted: true,
    channel: body.channel ?? 'email',
    template: body.template ?? 'generic',
    note: 'Skeleton: wire RabbitMQ consumer next',
  });
});

await app.listen({ port, host: '0.0.0.0' });
