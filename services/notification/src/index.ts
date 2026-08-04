import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  registerAuth,
  resolveAuthMode,
  verifyInternalToken,
  type AuthPrincipal,
} from '@nexus-one/satellite-kit';
import { AlertStore, ALERT_PRIORITIES, type AlertPriority } from './alerts.js';
import { canSendAlert } from './alertsAuthz.js';
import { ChatStore } from './chat.js';
import {
  createCoreChatDmFanout,
  safeChatDmFanout,
} from './chatFanout.js';
import { createDeliverySink } from './deliverySink.js';
import { createLogger } from './logger.js';
import { OutboxStore } from './outbox.js';
import { isAllowedEnqueueTemplate } from './notificationTemplates.js';
import { RabbitBus, type NotificationMessage } from './rabbit.js';

const port = Number(process.env.PORT ?? 8010);
const service = process.env.SERVICE_NAME ?? 'notification';
const logLevel = process.env.LOG_LEVEL ?? 'info';
const rabbitUrl = process.env.RABBITMQ_URL ?? '';
const databasePath = process.env.DATABASE_PATH ?? './data/notification.sqlite';
// Security review P0 finding (recurring): this service used to build the actor purely from
// X-Tenant-Id/X-User-Id headers — any caller hitting this service's own port (8010) directly
// (not through the BFF) could impersonate anyone. `registerAuth` validates the Bearer token
// against Core's /api/v1/me (introspect mode, the fail-closed default) and populates
// request.principal itself; nothing here trusts client-supplied identity headers.
const authMode = resolveAuthMode(process.env, service);
const coreIntrospectUrl = process.env.CORE_INTROSPECT_URL?.trim() || null;
// Security review P0 finding (recurring): was `NODE_ENV !== 'production'` — true by default in
// every environment except prod, which is exactly the kind of default-on lab flag that turns
// into a standing risk. Requires the explicit opt-in everywhere now.
const allowTestEndpoints = process.env.ALLOW_TEST_ENDPOINTS === '1';
const logger = createLogger(service, logLevel);
const deliverySink = createDeliverySink(process.env);
const chatDmFanout = createCoreChatDmFanout({
  coreBroadcastUrl: process.env.CORE_BROADCAST_URL?.trim() || null,
  internalToken: process.env.NEXUS_INTERNAL_TOKEN?.trim() || null,
});


const ALLOWED_CHANNELS = new Set(['email', 'sms', 'push']);

const chatBody = z.object({
  body: z.string().trim().min(1).max(2000),
  to_user_id: z
    .union([z.string().trim().min(1).max(64), z.number().int().positive()])
    .optional(),
  /** direct | tenant | role | tag | system — recipients resolved by BFF before fan-out */
  audience: z.enum(['direct', 'tenant', 'role', 'tag', 'system']).default('direct'),
  role: z.enum(['owner', 'admin', 'member', 'agent']).optional(),
  /** ADR-NX-036 — allowlisted chat tag when audience=tag */
  tag: z.enum(['support', 'billing', 'ops', 'vip', 'engineering']).optional(),
  /** BFF expands audiences into this list (authz enforced upstream). */
  recipient_user_ids: z
    .array(z.union([z.string().trim().min(1), z.number().int().positive()]))
    .max(200)
    .optional(),
});

const alertBody = z.object({
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(4000),
  priority: z.enum(ALERT_PRIORITIES as unknown as [AlertPriority, ...AlertPriority[]]).default('normal'),
  /** BFF resolves the "grupo" (audience) picker into concrete recipient_user_ids, same
   *  convention as chat's audience resolution — this service never resolves tenant
   *  membership/roles/tags itself. */
  recipient_user_ids: z
    .array(z.union([z.string().trim().min(1), z.number().int().positive()]))
    .min(1)
    .max(2000),
  /** epoch ms, null/omitted = send now */
  scheduled_at: z.number().int().positive().nullable().optional(),
});

const presenceBody = z.object({
  activity: z.boolean().default(true),
  manual_busy: z.boolean().optional(),
  preferred_status: z.enum(['available', 'busy', 'away', 'unavailable']).nullable().optional(),
});

const store = new OutboxStore(databasePath);
const chat = new ChatStore(store.db);
const alerts = new AlertStore(store.db);
const bus = new RabbitBus(rabbitUrl);
const metrics = {
  enqueued: 0,
  published: 0,
  delivered: 0,
  publish_errors: 0,
  chat_sent: 0,
};

const app = Fastify({ loggerInstance: logger });

registerAuth(app, { serviceName: service, authMode, coreIntrospectUrl });

app.setErrorHandler((error, request, reply) => {
  const statusCode = (error as { statusCode?: number }).statusCode ?? 500;
  const code = (error as { code?: string }).code ?? 'INTERNAL_ERROR';
  request.log.error(
    {
      err: error,
      correlation_id: (request as { correlationId?: string }).correlationId,
      tenant_id: request.principal?.tenantId,
      user_id: request.principal?.userId,
    },
    error.message,
  );
  if (!reply.sent) {
    void reply.status(statusCode).send({
      message: statusCode >= 500 ? 'Internal server error.' : error.message,
      error: code,
      correlation_id: (request as { correlationId?: string }).correlationId,
    });
  }
});

function requireActor(request: {
  principal?: AuthPrincipal;
}):
  | { tenantId: string; userId: string; role: string; capabilities?: string[] }
  | { error: string; code: string } {
  const p = request.principal;
  if (!p) {
    // registerAuth's preHandler hook throws (401/422) before the route body runs for any
    // non-public path, so this is normally unreachable — kept as a safe fallback.
    return { error: 'Unauthenticated.', code: 'UNAUTHENTICATED' };
  }
  return { tenantId: p.tenantId, userId: String(p.userId), role: p.role, capabilities: p.capabilities };
}

app.addHook('onRequest', async (req, reply) => {
  const incoming =
    (req.headers['x-correlation-id'] as string | undefined) ??
    (req.headers['x-request-id'] as string | undefined);
  (req as { correlationId?: string; _startedAt?: number }).correlationId =
    incoming?.trim() || randomUUID();
  (req as { _startedAt?: number })._startedAt = Date.now();
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('X-Frame-Options', 'DENY');
  reply.header('Referrer-Policy', 'no-referrer');
  reply.header(
    'Content-Security-Policy',
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  );
});

app.addHook('onResponse', async (req, reply) => {
  const started = (req as { _startedAt?: number })._startedAt;
  req.log.info(
    {
      service,
      correlation_id: (req as { correlationId?: string }).correlationId,
      // From the validated principal, not the raw (forgeable) request headers.
      tenant_id: req.principal?.tenantId,
      user_id: req.principal?.userId,
      route: req.url,
      method: req.method,
      status: reply.statusCode,
      duration_ms: started != null ? Date.now() - started : undefined,
    },
    'http_request',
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
  const body = request.body as {
    channel?: string;
    template?: string;
    url?: string;
    to?: string;
    subject?: string;
    body?: string;
  };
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

  const templateRaw =
    typeof body.template === 'string' ? body.template.trim().toLowerCase() : '';
  const template = templateRaw || 'generic';
  if (!isAllowedEnqueueTemplate(template)) {
    return reply.status(422).send({
      message: 'Invalid template. Allowed: catalog template ids only.',
      error: 'INVALID_TEMPLATE',
    });
  }

  let recipient: string | null = null;
  let subject: string | null = null;
  let emailBody: string | null = null;
  if (channel === 'email') {
    const to = typeof body.to === 'string' ? body.to.trim() : '';
    if (to.length > 0) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || to.length > 254) {
        return reply.status(422).send({
          message: 'Invalid to email.',
          error: 'INVALID_EMAIL',
        });
      }
      recipient = to;
    }
    if (typeof body.subject === 'string' && body.subject.trim()) {
      subject = body.subject.trim().slice(0, 200);
    }
    if (typeof body.body === 'string' && body.body.trim()) {
      emailBody = body.body.trim().slice(0, 4000);
    }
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
    template,
    correlationId,
    idempotencyKey: idemKey,
    recipient,
    subject,
    body: emailBody,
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
    delivery_sink: deliverySink.name,
  });
});

/** Recent sink deliveries (ADR-NX-025). */
app.get('/api/v1/notifications/delivered', async (request, reply) => {
  const limitRaw = Number((request.query as { limit?: string }).limit ?? 40);
  const limit = Number.isFinite(limitRaw)
    ? Math.min(100, Math.max(1, Math.floor(limitRaw)))
    : 40;
  return reply.send({
    data: store.listRecentDelivered(limit),
    sink: deliverySink.name,
  });
});

/**
 * Chat — offline-first. BFF resolve destinatários (super vs comum) e manda
 * `recipient_user_ids` + audience. Cada destinatário recebe DM + push outbox.
 */
app.post('/api/v1/chat/messages', async (request, reply) => {
  const actor = requireActor(request);
  if ('error' in actor) {
    return reply.status(401).send({ message: actor.error, error: actor.code });
  }
  const parsed = chatBody.safeParse(request.body);
  if (!parsed.success) {
    return reply.status(422).send({
      message: 'Invalid chat payload.',
      error: 'VALIDATION_ERROR',
      details: parsed.error.flatten(),
    });
  }

  const recipients = new Set<string>();
  if (parsed.data.recipient_user_ids?.length) {
    for (const id of parsed.data.recipient_user_ids) {
      recipients.add(String(id));
    }
  } else if (parsed.data.to_user_id != null) {
    recipients.add(String(parsed.data.to_user_id));
  }
  recipients.delete(actor.userId);

  if (recipients.size === 0) {
    return reply.status(422).send({
      message: 'No recipients (self-chat excluded).',
      error: 'NO_RECIPIENTS',
    });
  }

  const correlationId =
    (request as { correlationId?: string }).correlationId ?? randomUUID();
  const batchId = randomUUID();
  const audienceKey =
    parsed.data.audience === 'direct'
      ? 'direct'
      : parsed.data.audience === 'tag' && parsed.data.tag
        ? `tag:${parsed.data.tag}`
        : `${parsed.data.audience}${parsed.data.role ? `:${parsed.data.role}` : ''}`;
  const preview = parsed.data.body.slice(0, 80).replace(/\s+/g, ' ');
  const messages = [];
  const notifications = [];

  for (const toUserId of recipients) {
    const outbox = store.insertPending({
      channel: 'push',
      template: `chat_dm:${actor.userId}->${toUserId}:${preview}`,
      correlationId,
      idempotencyKey: null,
    });
    metrics.enqueued += 1;
    const message = chat.insert({
      tenantId: actor.tenantId,
      fromUserId: actor.userId,
      toUserId,
      body: parsed.data.body,
      outboxId: outbox.id,
      batchId,
      audience: audienceKey,
    });
    metrics.chat_sent += 1;
    messages.push(message);
    notifications.push({
      id: outbox.id,
      channel: outbox.channel,
      template: outbox.template,
      status: outbox.status,
      to_user_id: toUserId,
    });
    safeChatDmFanout(
      chatDmFanout,
      {
        tenant_id: actor.tenantId,
        correlation_id: correlationId,
        target_user_ids: [actor.userId, toUserId],
        message: {
          id: message.id,
          from_user_id: message.from_user_id,
          to_user_id: message.to_user_id,
          body: message.body,
          created_at: message.created_at,
          batch_id: message.batch_id,
          audience: message.audience,
        },
      },
      logger,
    );
  }

  return reply.status(201).send({
    batch_id: batchId,
    audience: audienceKey,
    count: messages.length,
    messages,
    notifications,
    message: messages[0],
    notification: notifications[0],
  });
});

app.get('/api/v1/chat/messages', async (request, reply) => {
  const actor = requireActor(request);
  if ('error' in actor) {
    return reply.status(401).send({ message: actor.error, error: actor.code });
  }
  const peer = String((request.query as { peer_user_id?: string }).peer_user_id ?? '').trim();
  if (!peer) {
    return reply.status(422).send({
      message: 'peer_user_id is required.',
      error: 'VALIDATION_ERROR',
    });
  }
  if (peer === actor.userId) {
    return reply.status(422).send({
      message: 'Cannot chat with yourself.',
      error: 'SELF_CHAT',
    });
  }
  const data = chat.listThread({
    tenantId: actor.tenantId,
    userId: actor.userId,
    peerUserId: peer,
  });
  chat.markThreadRead({
    userId: actor.userId,
    peerUserId: peer,
    tenantId: actor.tenantId,
  });
  return reply.send({
    peer_user_id: peer,
    data,
    unread_conversations: chat.unreadConversationCount(actor.userId, actor.tenantId),
  });
});

app.get('/api/v1/chat/inbox', async (request, reply) => {
  const actor = requireActor(request);
  if ('error' in actor) {
    return reply.status(401).send({ message: actor.error, error: actor.code });
  }
  const unread = chat.unreadConversationCount(actor.userId, actor.tenantId);
  return reply.send({
    data: chat.inbox(actor.userId, actor.tenantId),
    unread_conversations: unread,
    /** Messenger-style: 1–9 show count; >9 = alert-only (no number). */
    badge: unread === 0 ? null : unread > 9 ? 'alert' : String(unread),
  });
});

app.post('/api/v1/presence/heartbeat', async (request, reply) => {
  const actor = requireActor(request);
  if ('error' in actor) {
    return reply.status(401).send({ message: actor.error, error: actor.code });
  }
  const parsed = presenceBody.safeParse(request.body ?? {});
  if (!parsed.success) {
    return reply.status(422).send({
      message: 'Invalid presence payload.',
      error: 'VALIDATION_ERROR',
    });
  }
  const row = chat.heartbeat({
    userId: actor.userId,
    tenantId: actor.tenantId,
    activity: parsed.data.activity,
    manualBusy: parsed.data.manual_busy,
    preferredStatus: parsed.data.preferred_status,
  });
  return reply.send({
    ...chat.effectivePresence(actor.userId, actor.tenantId),
    manual_busy: Boolean(row.manual_busy),
    preferred_status: row.preferred_status,
  });
});

app.get('/api/v1/presence', async (request, reply) => {
  const actor = requireActor(request);
  if ('error' in actor) {
    return reply.status(401).send({ message: actor.error, error: actor.code });
  }
  const raw = String((request.query as { user_ids?: string }).user_ids ?? '').trim();
  const ids = raw
    ? raw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 200)
    : [];
  return reply.send({
    data: chat.listPresence(ids, actor.tenantId),
  });
});

/**
 * Alerts — RN request: título, texto, prioridade e um grupo-alvo (o BFF resolve o grupo em
 * recipient_user_ids concretos, mesma convenção do chat). Só owner/admin/agent podem enviar;
 * qualquer membro pode ver os alertas pendentes destinados a ele e confirmar leitura.
 */
app.post('/api/v1/alerts', async (request, reply) => {
  const actor = requireActor(request);
  if ('error' in actor) {
    return reply.status(401).send({ message: actor.error, error: actor.code });
  }
  // B3 R5-01 — role ceiling AND (if a profile is assigned) capability; see alertsAuthz.ts.
  const decision = canSendAlert(actor);
  if (!decision.allowed) {
    return reply.status(403).send({
      message: decision.message,
      error: decision.reason === 'CAPABILITY' ? 'CAPABILITY_DENIED' : 'FORBIDDEN',
    });
  }
  const parsed = alertBody.safeParse(request.body);
  if (!parsed.success) {
    return reply.status(422).send({
      message: 'Invalid alert payload.',
      error: 'VALIDATION_ERROR',
      details: parsed.error.flatten(),
    });
  }
  const row = alerts.create({
    tenantId: actor.tenantId,
    senderUserId: actor.userId,
    title: parsed.data.title,
    body: parsed.data.body,
    priority: parsed.data.priority,
    recipientUserIds: parsed.data.recipient_user_ids.map(String),
    scheduledAt: parsed.data.scheduled_at ?? null,
  });
  metrics.enqueued += 1;
  return reply.status(201).send({
    ...row,
    recipient_user_ids: JSON.parse(row.recipient_user_ids),
  });
});

app.get('/api/v1/alerts', async (request, reply) => {
  const actor = requireActor(request);
  if ('error' in actor) {
    return reply.status(401).send({ message: actor.error, error: actor.code });
  }
  const rows = alerts.listSentForTenant(actor.tenantId, 50);
  return reply.send({
    data: rows.map((r) => ({ ...r, recipient_user_ids: JSON.parse(r.recipient_user_ids) })),
  });
});

/** Persistent/offline-first: whatever this user hasn't acknowledged yet, highest priority first. */
app.get('/api/v1/alerts/pending', async (request, reply) => {
  const actor = requireActor(request);
  if ('error' in actor) {
    return reply.status(401).send({ message: actor.error, error: actor.code });
  }
  return reply.send({ data: alerts.listPendingForUser(actor.userId, actor.tenantId) });
});

app.post<{ Params: { receiptId: string } }>(
  '/api/v1/alerts/:receiptId/acknowledge',
  async (request, reply) => {
    const actor = requireActor(request);
    if ('error' in actor) {
      return reply.status(401).send({ message: actor.error, error: actor.code });
    }
    const ok = alerts.acknowledge(request.params.receiptId, actor.userId, actor.tenantId);
    if (!ok) {
      return reply.status(404).send({
        message: 'Alert receipt not found.',
        error: 'NOT_FOUND',
      });
    }
    return reply.send({ ok: true });
  },
);

/** ADR-NX-029 — Core DSAR fan-out (internal token). */
app.post('/api/v1/internal/erasure', async (request, reply) => {
  const expected = process.env.NEXUS_INTERNAL_TOKEN?.trim() ?? '';
  if (!expected) {
    return reply.status(503).send({
      message: 'Internal service token not configured.',
      error: 'INTERNAL_TOKEN_MISSING',
    });
  }
  const provided = String(request.headers['x-nexus-internal-token'] ?? '');
  if (!verifyInternalToken(expected, provided)) {
    return reply.status(401).send({
      message: 'Invalid internal service token.',
      error: 'UNAUTHORIZED',
    });
  }
  const body = request.body as { user_id?: string | number };
  const userId = String(body?.user_id ?? '').trim();
  if (!userId || userId.length > 64) {
    return reply.status(422).send({
      message: 'user_id is required.',
      error: 'VALIDATION_ERROR',
    });
  }
  const chatResult = chat.eraseSubject(userId);
  const alertResult = alerts.eraseSubject(userId);
  return reply.send({
    erased: true,
    service: 'notification',
    user_id: userId,
    ...chatResult,
    ...alertResult,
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
            ...(row.recipient ? { to: row.recipient } : {}),
            ...(row.subject ? { subject: row.subject } : {}),
            ...(row.body ? { body: row.body } : {}),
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
    const result = await deliverySink.deliver(msg);
    app.log.info(
      {
        outbox_id: msg.outbox_id,
        channel: msg.channel,
        template: msg.template,
        correlation_id: msg.correlation_id,
        sink: result.sink,
        sink_detail: result.detail,
      },
      'notification delivered',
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
