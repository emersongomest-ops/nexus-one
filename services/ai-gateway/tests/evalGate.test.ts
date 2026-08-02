import { describe, expect, it } from 'vitest';
import {
  assessHallucination,
  buildEvalReport,
  citationCoverage,
} from '../src/evalGate.js';

describe('evalGate', () => {
  it('keeps stub answers low risk', () => {
    const r = assessHallucination({
      answer: 'Resposta stub (sem provider externo): oi',
      citations: [],
      promptId: 'nx.generic.assist',
    });
    expect(r.risk).toBeLessThan(0.1);
  });

  it('flags ungrounded policy ids', () => {
    const r = assessHallucination({
      answer: 'Conforme RN-999 você deve pagar amanhã.',
      citations: [],
      promptId: 'nx.finance.boleto',
    });
    expect(r.risk).toBeGreaterThan(0.5);
    expect(r.flags).toContain('unsupported_policy_id');
  });

  it('raises coverage when titles appear in answer', () => {
    const cov = citationCoverage(
      [{ title: 'Política financeira', source: 'knowledge://doc-1' }],
      'Veja Política financeira para boletos.',
    );
    expect(cov).toBeGreaterThan(0.7);
  });

  it('builds confidence from signals', () => {
    const report = buildEvalReport({
      provider: 'stub',
      promptId: 'nx.finance.boleto',
      answer: 'Resposta stub (sem provider externo): boleto',
      citations: [
        {
          source: 'knowledge://doc-1',
          title: 'Política financeira',
          excerpt: 'Boleto vencido exige playbook.',
        },
      ],
      toolCalls: [
        {
          id: 't1',
          name: 'knowledge.retrieve',
          arguments: {},
          status: 'ok',
          result_summary: '1',
        },
      ],
      moderationInput: 'pass',
      moderationOutput: 'pass',
      moderationFlags: [],
    });
    expect(report.confidence).toBeGreaterThan(0.3);
    expect(report.tools_used).toBe(1);
    expect(report.hallucination_risk).toBeLessThan(0.2);
  });
});
