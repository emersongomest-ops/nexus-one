import { describe, expect, it } from 'vitest';
import {
  executeToolPlan,
  listTools,
  planTools,
} from '../src/tools.js';

describe('tools', () => {
  it('catalog is allowlisted', () => {
    const ids = listTools().map((t) => t.id);
    expect(ids).toContain('knowledge.retrieve');
    expect(ids).toContain('ticket.checklist');
    expect(ids).toContain('datetime.utc_now');
  });

  it('plans knowledge retrieve for any prompt', () => {
    const plan = planTools({
      promptId: 'nx.generic.assist',
      prompt: 'olá',
    });
    expect(plan.map((p) => p.name)).toEqual(['knowledge.retrieve']);
  });

  it('adds ticket checklist for ticket prompt', () => {
    const plan = planTools({
      promptId: 'nx.tickets.suggest_reply',
      prompt: 'cliente sem acesso',
    });
    expect(plan.map((p) => p.name)).toContain('ticket.checklist');
  });

  it('executes plan with citation summary', () => {
    const calls = executeToolPlan(
      [{ name: 'knowledge.retrieve', arguments: { query: 'boleto' } }],
      { citationCount: 2 },
    );
    expect(calls).toHaveLength(1);
    expect(calls[0]?.status).toBe('ok');
    expect(calls[0]?.result_summary).toMatch(/2 citation/);
  });
});
