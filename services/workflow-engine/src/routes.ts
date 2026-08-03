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
  resolveRuleActions,
  formatThen,
  type RuleStore,
  type WfRuleRecord,
} from './ruleStore.js';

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
  else_actions: z.array(actionSchema).max(12).optional().default([]),
});

const rulePatchBody = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  enabled: z.boolean().optional(),
  when_all: z.array(conditionSchema).min(1).max(12).optional(),
  then_actions: z.array(actionSchema).min(1).max(12).optional(),
  else_actions: z.array(actionSchema).max(12).optional(),
});

const startBody = z.object({
  rule_id: z.string().trim().min(1).max(120),
  input: z.record(z.unknown()).default({}),
});

let activeStore: RuleStore | null = null;

/**
 * Security review P1 (2nd pass) — mutation routes only checked `principal.tenantId`, so any
 * authenticated tenant member (not just owner/admin/agent) could create, edit, delete, or run
 * automations via a direct API call — the no-code builder UI hiding buttons is not
 * authorization. Read-only routes (catalog/list/executions) stay open to any tenant member.
 */
function canManageWorkflows(role: string | undefined): boolean {
  return role === 'owner' || role === 'admin' || role === 'agent';
}

function publicRule(row: WfRuleRecord) {
  return {
    id: row.id,
    name: row.name,
    enabled: row.enabled,
    when: row.when,
    then: row.then,
    else: row.else,
    when_all: row.when_all,
    then_actions: row.then_actions,
    else_actions: row.else_actions,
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
    if (!canManageWorkflows(request.principal?.role)) {
      return reply.status(403).send({
        message: 'Only owner/admin/agent can create automation rules.',
        error: 'FORBIDDEN',
        correlation_id: request.correlationId,
      });
    }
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
      if (!canManageWorkflows(request.principal?.role)) {
        return reply.status(403).send({
          message: 'Only owner/admin/agent can edit automation rules.',
          error: 'FORBIDDEN',
          correlation_id: request.correlationId,
        });
      }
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
        parsed.data.then_actions === undefined &&
        parsed.data.else_actions === undefined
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
      if (!canManageWorkflows(request.principal?.role)) {
        return reply.status(403).send({
          message: 'Only owner/admin/agent can delete automation rules.',
          error: 'FORBIDDEN',
          correlation_id: request.correlationId,
        });
      }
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
    if (!canManageWorkflows(request.principal?.role)) {
      return reply.status(403).send({
        message: 'Only owner/admin/agent can run automation rules.',
        error: 'FORBIDDEN',
        correlation_id: request.correlationId,
      });
    }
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

    const resolved = resolveRuleActions(rule, parsed.data.input);
    const execution = ruleStore.recordExecution({
      id: randomUUID(),
      tenantId,
      ruleId: rule.id,
      status: 'completed',
      input: parsed.data.input,
      result: {
        branch: resolved.branch,
        matched: resolved.matched,
        when: rule.when,
        then: rule.then,
        else: rule.else,
        executed: formatThen(resolved.actions),
        when_all: rule.when_all,
        then_actions: rule.then_actions,
        else_actions: rule.else_actions,
        actions_run: resolved.actions,
        audited: true,
      },
    });
    metrics.incDomainOp();
    return reply.status(201).send(execution);
  });

  app.get('/api/v1/workflows/executions', async (request) => {
    const tenantId = request.principal!.tenantId;
    const rows = ruleStore.listExecutions(tenantId, 50);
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
      const execution = ruleStore.getExecution(request.principal!.tenantId, request.params.id);
      if (!execution) {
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
  activeStore?.clearForTests();
}
