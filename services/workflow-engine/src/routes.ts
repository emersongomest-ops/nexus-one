import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';

type Execution = {
  id: string;
  rule_id: string;
  tenant_id: string;
  status: 'completed' | 'rejected';
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  created_at: string;
};

const RULES = [
  {
    id: 'escalate_open_ticket',
    when: 'ticket.status == open AND age_hours > 24',
    then: 'notify_ops + raise_priority',
  },
  {
    id: 'billing_overdue_nudge',
    when: 'invoice.status == overdue',
    then: 'enqueue_notification(email)',
  },
] as const;

const startBody = z.object({
  rule_id: z.string().trim().min(1).max(120),
  input: z.record(z.unknown()).default({}),
});

const store = new Map<string, Execution>();

export function registerWfRoutes(app: FastifyInstance, metrics: MetricsRegistry): void {
  app.get('/api/v1/workflows/rules', async (request) => {
    metrics.incDomainOp();
    return {
      data: RULES,
      tenant_id: request.principal?.tenantId,
      correlation_id: request.correlationId,
    };
  });

  app.post('/api/v1/workflows/executions', async (request, reply) => {
    const parsed = startBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Invalid execution payload.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
        correlation_id: request.correlationId,
      });
    }

    const rule = RULES.find((r) => r.id === parsed.data.rule_id);
    if (!rule) {
      return reply.status(404).send({
        message: 'Rule not found.',
        error: 'RULE_NOT_FOUND',
        correlation_id: request.correlationId,
      });
    }

    const tenantId = request.principal!.tenantId;
    const execution: Execution = {
      id: randomUUID(),
      rule_id: rule.id,
      tenant_id: tenantId,
      status: 'completed',
      input: parsed.data.input,
      result: { when: rule.when, then: rule.then, audited: true },
      created_at: new Date().toISOString(),
    };
    store.set(execution.id, execution);
    metrics.incDomainOp();
    return reply.status(201).send(execution);
  });

  app.get('/api/v1/workflows/executions', async (request) => {
    const tenantId = request.principal!.tenantId;
    const rows = [...store.values()]
      .filter((e) => e.tenant_id === tenantId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 50);
    metrics.incDomainOp();
    return {
      data: rows,
      tenant_id: tenantId,
      correlation_id: request.correlationId,
    };
  });

  app.get<{ Params: { id: string } }>('/api/v1/workflows/executions/:id', async (request, reply) => {
    const execution = store.get(request.params.id);
    if (!execution || execution.tenant_id !== request.principal!.tenantId) {
      return reply.status(404).send({
        message: 'Execution not found.',
        error: 'EXECUTION_NOT_FOUND',
        correlation_id: request.correlationId,
      });
    }
    metrics.incDomainOp();
    return execution;
  });
}

export function __clearExecutionsForTests(): void {
  store.clear();
}
