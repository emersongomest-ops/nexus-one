import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { MetricsRegistry } from '@nexus-one/satellite-kit';
import {
  WF_ACTIONS,
  WF_CHANNELS,
  WF_FIELDS,
  WF_OPS,
  workflowCatalog,
  type RuleStore,
  type WfRuleRecord,
} from './ruleStore.js';

type Execution = {
  id: string;
  rule_id: string;
  tenant_id: string;
  status: 'completed' | 'rejected';
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  created_at: string;
};

const conditionSchema = z.object({
  field: z.enum(WF_FIELDS),
  op: z.enum(WF_OPS),
  value: z.string().trim().min(1).max(120),
});

const actionSchema = z.object({
  type: z.enum(WF_ACTIONS),
  channel: z.enum(WF_CHANNELS).optional(),
});

const ruleBody = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9][a-z0-9_-]*$/i)
    .optional(),
  name: z.string().trim().min(1).max(120),
  enabled: z.boolean().optional(),
  when_all: z.array(conditionSchema).min(1).max(12),
  then_actions: z.array(actionSchema).min(1).max(12),
});

const rulePatchBody = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  enabled: z.boolean().optional(),
  when_all: z.array(conditionSchema).min(1).max(12).optional(),
  then_actions: z.array(actionSchema).min(1).max(12).optional(),
});

const startBody = z.object({
  rule_id: z.string().trim().min(1).max(120),
  input: z.record(z.unknown()).default({}),
});

const executions = new Map<string, Execution>();
let activeStore: RuleStore | null = null;

function publicRule(row: WfRuleRecord) {
  return {
    id: row.id,
    name: row.name,
    enabled: row.enabled,
    when: row.when,
    then: row.then,
    when_all: row.when_all,
    then_actions: row.then_actions,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function registerWfRoutes(
  app: FastifyInstance,
  metrics: MetricsRegistry,
  ruleStore: RuleStore,
): void {
  activeStore = ruleStore;
  app.get('/api/v1/workflows/catalog', async (request) => {
    metrics.incDomainOp();
    return {
      data: workflowCatalog(),
      tenant_id: request.principal?.tenantId,
      correlation_id: request.correlationId,
    };
  });

  app.get('/api/v1/workflows/rules', async (request) => {
    const tenantId = request.principal!.tenantId;
    metrics.incDomainOp();
    return {
      data: ruleStore.list(tenantId).map(publicRule),
      tenant_id: tenantId,
      correlation_id: request.correlationId,
    };
  });

  app.post('/api/v1/workflows/rules', async (request, reply) => {
    const parsed = ruleBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(422).send({
        message: 'Invalid rule payload.',
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten(),
        correlation_id: request.correlationId,
      });
    }
    const tenantId = request.principal!.tenantId;
    try {
      const row = ruleStore.create(tenantId, parsed.data);
      metrics.incDomainOp();
      return reply.status(201).send(publicRule(row));
    } catch (err) {
      const e = err as { statusCode?: number; code?: string; message: string };
      if (e.statusCode === 409) {
        return reply.status(409).send({
          message: e.message,
          error: e.code ?? 'RULE_EXISTS',
          correlation_id: request.correlationId,
        });
      }
      throw err;
    }
  });

  app.patch<{ Params: { id: string } }>(
    '/api/v1/workflows/rules/:id',
    async (request, reply) => {
      const parsed = rulePatchBody.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(422).send({
          message: 'Invalid rule patch.',
          error: 'VALIDATION_ERROR',
          details: parsed.error.flatten(),
          correlation_id: request.correlationId,
        });
      }
      if (
        parsed.data.name === undefined &&
        parsed.data.enabled === undefined &&
        parsed.data.when_all === undefined &&
        parsed.data.then_actions === undefined
      ) {
        return reply.status(422).send({
          message: 'Empty patch.',
          error: 'VALIDATION_ERROR',
          correlation_id: request.correlationId,
        });
      }
      const tenantId = request.principal!.tenantId;
      const row = ruleStore.update(tenantId, request.params.id, parsed.data);
      if (!row) {
        return reply.status(404).send({
          message: 'Rule not found.',
          error: 'RULE_NOT_FOUND',
          correlation_id: request.correlationId,
        });
      }
      metrics.incDomainOp();
      return publicRule(row);
    },
  );

  app.delete<{ Params: { id: string } }>(
    '/api/v1/workflows/rules/:id',
    async (request, reply) => {
      const tenantId = request.principal!.tenantId;
      const ok = ruleStore.delete(tenantId, request.params.id);
      if (!ok) {
        return reply.status(404).send({
          message: 'Rule not found.',
          error: 'RULE_NOT_FOUND',
          correlation_id: request.correlationId,
        });
      }
      metrics.incDomainOp();
      return reply.status(204).send();
    },
  );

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

    const tenantId = request.principal!.tenantId;
    const rule = ruleStore.get(tenantId, parsed.data.rule_id);
    if (!rule || !rule.enabled) {
      return reply.status(404).send({
        message: 'Rule not found.',
        error: 'RULE_NOT_FOUND',
        correlation_id: request.correlationId,
      });
    }

    const execution: Execution = {
      id: randomUUID(),
      rule_id: rule.id,
      tenant_id: tenantId,
      status: 'completed',
      input: parsed.data.input,
      result: {
        when: rule.when,
        then: rule.then,
        when_all: rule.when_all,
        then_actions: rule.then_actions,
        audited: true,
      },
      created_at: new Date().toISOString(),
    };
    executions.set(execution.id, execution);
    metrics.incDomainOp();
    return reply.status(201).send(execution);
  });

  app.get('/api/v1/workflows/executions', async (request) => {
    const tenantId = request.principal!.tenantId;
    const rows = [...executions.values()]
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

  app.get<{ Params: { id: string } }>(
    '/api/v1/workflows/executions/:id',
    async (request, reply) => {
      const execution = executions.get(request.params.id);
      if (!execution || execution.tenant_id !== request.principal!.tenantId) {
        return reply.status(404).send({
          message: 'Execution not found.',
          error: 'EXECUTION_NOT_FOUND',
          correlation_id: request.correlationId,
        });
      }
      metrics.incDomainOp();
      return execution;
    },
  );
}

export function __clearExecutionsForTests(): void {
  executions.clear();
  activeStore?.clearForTests();
}
