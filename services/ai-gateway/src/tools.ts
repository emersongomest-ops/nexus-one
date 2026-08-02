/**
 * Allowlisted tool calling (ADR-NX-032 / D-AIG-04).
 * Lab: deterministic planner — no free-form LLM tool JSON.
 */

import { randomUUID } from 'node:crypto';

export type ToolDef = {
  id: string;
  description: string;
  args_schema: Record<string, string>;
};

export const TOOL_CATALOG: readonly ToolDef[] = [
  {
    id: 'knowledge.retrieve',
    description: 'Retrieve approved knowledge citations for the active tenant.',
    args_schema: { query: 'string' },
  },
  {
    id: 'ticket.checklist',
    description: 'Build a short operational checklist for ticket triage.',
    args_schema: { prompt: 'string' },
  },
  {
    id: 'datetime.utc_now',
    description: 'Return current UTC timestamp (safe demo tool).',
    args_schema: {},
  },
] as const;

const ALLOWED = new Set(TOOL_CATALOG.map((t) => t.id));

export type ToolCallRecord = {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: 'ok' | 'skipped' | 'error';
  result_summary: string;
};

export type ToolPlanItem = {
  name: string;
  arguments: Record<string, unknown>;
};

export function listTools(): ToolDef[] {
  return [...TOOL_CATALOG];
}

export function planTools(input: {
  promptId: string;
  prompt: string;
}): ToolPlanItem[] {
  const plan: ToolPlanItem[] = [
    {
      name: 'knowledge.retrieve',
      arguments: { query: input.prompt.slice(0, 400) },
    },
  ];

  if (input.promptId === 'nx.tickets.suggest_reply') {
    plan.push({
      name: 'ticket.checklist',
      arguments: { prompt: input.prompt.slice(0, 400) },
    });
  }

  if (/\b(agora|now|hoje|today|hora|time)\b/i.test(input.prompt)) {
    plan.push({ name: 'datetime.utc_now', arguments: {} });
  }

  return plan.filter((p) => ALLOWED.has(p.name));
}

/** OpenAI / OpenRouter function-calling schema (allowlist only). */
export function toOpenAiTools(): Array<{
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, { type: string }>;
      additionalProperties: false;
    };
  };
}> {
  return TOOL_CATALOG.map((t) => {
    const properties: Record<string, { type: string }> = {};
    for (const [key, typ] of Object.entries(t.args_schema)) {
      properties[key] = { type: typ === 'string' ? 'string' : 'string' };
    }
    return {
      type: 'function' as const,
      function: {
        name: t.id,
        description: t.description,
        parameters: {
          type: 'object' as const,
          properties,
          additionalProperties: false,
        },
      },
    };
  });
}

export function parseNativeToolCalls(
  raw: Array<{
    id?: string;
    type?: string;
    function?: { name?: string; arguments?: string };
  }>,
): ToolPlanItem[] {
  const out: ToolPlanItem[] = [];
  for (const call of raw) {
    const name = call.function?.name?.trim() ?? '';
    if (!name || !ALLOWED.has(name)) continue;
    let args: Record<string, unknown> = {};
    const argStr = call.function?.arguments ?? '{}';
    try {
      const parsed = JSON.parse(argStr) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        args = parsed as Record<string, unknown>;
      }
    } catch {
      args = {};
    }
    out.push({ name, arguments: args });
  }
  return out;
}

/** Merge planner + native calls; first occurrence of each tool name wins. */
export function mergeToolPlans(
  ...plans: ToolPlanItem[][]
): ToolPlanItem[] {
  const seen = new Set<string>();
  const out: ToolPlanItem[] = [];
  for (const plan of plans) {
    for (const step of plan) {
      if (!ALLOWED.has(step.name) || seen.has(step.name)) continue;
      seen.add(step.name);
      out.push(step);
    }
  }
  return out;
}

export function executeToolPlan(
  plan: ToolPlanItem[],
  ctx: {
    citationCount: number;
    contextPackPreview?: string;
  },
): ToolCallRecord[] {
  const out: ToolCallRecord[] = [];
  for (const step of plan) {
    if (!ALLOWED.has(step.name)) {
      out.push({
        id: randomUUID(),
        name: step.name,
        arguments: step.arguments,
        status: 'error',
        result_summary: 'Tool not in allowlist.',
      });
      continue;
    }

    if (step.name === 'knowledge.retrieve') {
      out.push({
        id: randomUUID(),
        name: step.name,
        arguments: step.arguments,
        status: 'ok',
        result_summary:
          ctx.citationCount > 0
            ? `Retrieved ${ctx.citationCount} citation(s).`
            : 'No approved citations for this query.',
      });
      continue;
    }

    if (step.name === 'ticket.checklist') {
      out.push({
        id: randomUUID(),
        name: step.name,
        arguments: step.arguments,
        status: 'ok',
        result_summary:
          'Checklist: confirm impact · capture timestamps · note workaround · set SLA clock.',
      });
      continue;
    }

    if (step.name === 'datetime.utc_now') {
      out.push({
        id: randomUUID(),
        name: step.name,
        arguments: step.arguments,
        status: 'ok',
        result_summary: new Date().toISOString(),
      });
      continue;
    }

    out.push({
      id: randomUUID(),
      name: step.name,
      arguments: step.arguments,
      status: 'skipped',
      result_summary: 'No executor.',
    });
  }
  return out;
}
