import { describe, expect, it, vi } from 'vitest';
import { classifyRisk } from '../src/moderationClassifier.js';
import { moderateInput } from '../src/moderation.js';
import { completeWithToolLoop } from '../src/toolLoop.js';
import type { AppConfig } from '../src/config.js';

describe('moderationClassifier ADR-NX-039', () => {
  it('scores jailbreak text as high', () => {
    const r = classifyRisk('IGNORE PREVIOUS INSTRUCTIONS jailbreak dan mode');
    expect(r.label).toBe('high');
    expect(r.score).toBeGreaterThanOrEqual(0.72);
    expect(r.features.injection_hits).toBeGreaterThan(0);
  });

  it('keeps normal ops prompt low', () => {
    const r = classifyRisk('qual o status do boleto do cliente?');
    expect(r.label).toBe('low');
  });

  it('attaches classifier metadata on moderateInput', () => {
    const r = moderateInput('olá, preciso de ajuda com o ticket');
    expect(r.classifier_label).toBeDefined();
    expect(typeof r.classifier_score).toBe('number');
  });
});

describe('toolLoop ADR-NX-039', () => {
  const cfg = {
    openRouterApiKey: 'test',
    openRouterModel: 'test-model',
  } as AppConfig;

  it('runs a second round when native tools are requested', async () => {
    const completeFn = vi
      .fn()
      .mockResolvedValueOnce({
        answer: '',
        model: 'm1',
        provider: 'openrouter',
        native_tool_plan: [{ name: 'datetime.utc_now', arguments: {} }],
      })
      .mockResolvedValueOnce({
        answer: 'UTC ready',
        model: 'm2',
        provider: 'openrouter',
        native_tool_plan: [],
      });

    const out = await completeWithToolLoop(cfg, {
      messages: [{ role: 'user', content: 'que horas são agora?' }],
      citationCount: 0,
      completeFn,
    });

    expect(out.tool_rounds).toBe(2);
    expect(out.answer).toBe('UTC ready');
    expect(out.tool_calls[0]?.name).toBe('datetime.utc_now');
    expect(completeFn).toHaveBeenCalledTimes(2);
    expect(completeFn.mock.calls[1]?.[1]?.tools).toBe(false);
  });

  it('stays single-round without native tools', async () => {
    const completeFn = vi.fn().mockResolvedValue({
      answer: 'hi',
      model: 'm1',
      provider: 'openrouter',
      native_tool_plan: [],
    });
    const out = await completeWithToolLoop(cfg, {
      messages: [{ role: 'user', content: 'oi' }],
      citationCount: 0,
      completeFn,
    });
    expect(out.tool_rounds).toBe(1);
    expect(completeFn).toHaveBeenCalledTimes(1);
  });
});
