/**
 * Hallucination heuristics + confidence eval (ADR-NX-032 / D-AIG-04).
 */

import type { ModerationVerdict } from './moderation.js';
import type { ToolCallRecord } from './tools.js';

export type CitationLike = {
  source?: string;
  title?: string;
  excerpt?: string;
};

export type EvalReport = {
  moderation: {
    input: ModerationVerdict;
    output: ModerationVerdict;
    flags: string[];
  };
  hallucination_risk: number;
  citation_coverage: number;
  tools_used: number;
  confidence: number;
  flags: string[];
};

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/**
 * Heuristic hallucination risk (0 = safe, 1 = high).
 * Prefers citation grounding; stub honesty lowers risk.
 */
export function assessHallucination(input: {
  answer: string;
  citations: CitationLike[];
  promptId: string;
}): { risk: number; flags: string[] } {
  const flags: string[] = [];
  let risk = 0;
  const answer = input.answer;
  const hasCitations = input.citations.length > 0;
  const stubHonest =
    /\b(stub|sem provider externo|sin provider externo|no external provider)\b/i.test(
      answer,
    );

  if (stubHonest) {
    return { risk: 0.05, flags: ['stub_honest'] };
  }

  const inventsPolicyId =
    /\b(RN-\d{2,}|policy\s*#?\s*\d{2,}|política\s*n[ºo°.]?\s*\d{2,})\b/i.test(
      answer,
    );
  if (inventsPolicyId && !hasCitations) {
    risk += 0.45;
    flags.push('unsupported_policy_id');
  }

  const absoluteClaim =
    /\b(sempre|never|always|obrigatório|mandatory|conforme (a )?política)\b/i.test(
      answer,
    );
  if (absoluteClaim && !hasCitations) {
    risk += 0.25;
    flags.push('ungrounded_absolute');
  }

  if (input.promptId === 'nx.finance.boleto' && !hasCitations) {
    risk += 0.2;
    flags.push('finance_without_citations');
  }

  if (hasCitations) {
    risk = Math.max(0, risk - 0.35);
    flags.push('citation_grounded');
  }

  return { risk: clamp01(risk), flags };
}

export function citationCoverage(
  citations: CitationLike[],
  answer: string,
): number {
  if (citations.length === 0) {
    // Honest empty is better than fake grounding.
    if (/\b(sem cita|no citation|sin citaci|empty|não h[aá]|no approved)\b/i.test(answer)) {
      return 0.4;
    }
    return 0.1;
  }
  const hay = answer.toLowerCase();
  let hits = 0;
  for (const c of citations) {
    const needle = (c.title ?? c.source ?? '').toLowerCase().slice(0, 40);
    if (needle && hay.includes(needle.slice(0, 12))) hits += 1;
  }
  const ratio = hits / citations.length;
  return clamp01(0.55 + ratio * 0.45);
}

export function buildEvalReport(input: {
  provider: string;
  promptId: string;
  answer: string;
  citations: CitationLike[];
  toolCalls: ToolCallRecord[];
  moderationInput: ModerationVerdict;
  moderationOutput: ModerationVerdict;
  moderationFlags: string[];
}): EvalReport {
  const hallu = assessHallucination({
    answer: input.answer,
    citations: input.citations,
    promptId: input.promptId,
  });
  const coverage = citationCoverage(input.citations, input.answer);
  const toolsUsed = input.toolCalls.filter((t) => t.status === 'ok').length;

  let base =
    input.provider === 'openrouter'
      ? 0.72
      : input.promptId === 'nx.tickets.suggest_reply'
        ? 0.55
        : 0.42;

  let confidence =
    base +
    coverage * 0.18 -
    hallu.risk * 0.4 -
    (input.moderationFlags.length > 0 ? 0.08 : 0) +
    Math.min(0.06, toolsUsed * 0.02);

  if (input.moderationOutput === 'block' || input.moderationInput === 'block') {
    confidence = Math.min(confidence, 0.25);
  }

  const flags = [
    ...new Set([...input.moderationFlags, ...hallu.flags]),
  ];

  return {
    moderation: {
      input: input.moderationInput,
      output: input.moderationOutput,
      flags: input.moderationFlags,
    },
    hallucination_risk: hallu.risk,
    citation_coverage: Number(coverage.toFixed(3)),
    tools_used: toolsUsed,
    confidence: Number(clamp01(confidence).toFixed(3)),
    flags,
  };
}
