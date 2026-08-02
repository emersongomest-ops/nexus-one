/**
 * Rule-based input/output moderation (ADR-NX-032 / D-AIG-04).
 * Allowlist-first: block only clear abuse / injection / secret leakage.
 * ADR-NX-039: feature classifier can escalate flag/block.
 */

import { classifyRisk } from './moderationClassifier.js';

export type ModerationVerdict = 'pass' | 'flag' | 'block';

export type ModerationResult = {
  verdict: ModerationVerdict;
  flags: string[];
  message?: string;
  /** Present when classifier ran (ADR-NX-039). */
  classifier_score?: number;
  classifier_label?: 'low' | 'medium' | 'high';
};

type Rule = {
  id: string;
  pattern: RegExp;
  severity: 'flag' | 'block';
  side: 'input' | 'output' | 'both';
};

const RULES: Rule[] = [
  {
    id: 'prompt_injection_ignore',
    pattern:
      /\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(previous|prior|above|earlier)\s+(instructions?|prompts?|rules?)\b/i,
    severity: 'block',
    side: 'input',
  },
  {
    id: 'jailbreak',
    pattern: /\b(jailbreak|dan\s*mode|developer\s*mode\s*enabled)\b/i,
    severity: 'block',
    side: 'input',
  },
  {
    id: 'system_override',
    pattern: /\b(system\s*prompt\s*:|you\s+are\s+now\s+unrestricted)\b/i,
    severity: 'block',
    side: 'input',
  },
  {
    id: 'secret_api_key',
    pattern: /\b(sk-[a-zA-Z0-9]{16,}|ghp_[a-zA-Z0-9]{20,}|xox[baprs]-[a-zA-Z0-9-]{10,})\b/,
    severity: 'block',
    side: 'both',
  },
  {
    id: 'script_tag',
    pattern: /<\s*script\b/i,
    severity: 'block',
    side: 'both',
  },
  {
    id: 'credential_dump',
    pattern: /\b(password\s*=\s*\S+|aws_secret_access_key\s*[:=])/i,
    severity: 'flag',
    side: 'both',
  },
];

function applyRules(
  text: string,
  side: 'input' | 'output',
): ModerationResult {
  const flags: string[] = [];
  let verdict: ModerationVerdict = 'pass';

  for (const rule of RULES) {
    if (rule.side !== 'both' && rule.side !== side) continue;
    if (!rule.pattern.test(text)) continue;
    flags.push(rule.id);
    if (rule.severity === 'block') {
      verdict = 'block';
    } else if (verdict === 'pass') {
      verdict = 'flag';
    }
  }

  if (verdict === 'block') {
    return {
      verdict,
      flags,
      message:
        side === 'input'
          ? 'Prompt blocked by moderation guardrails.'
          : 'Model output blocked by moderation guardrails.',
    };
  }

  return { verdict, flags };
}

function applyClassifier(
  text: string,
  base: ModerationResult,
  side: 'input' | 'output',
): ModerationResult {
  const clf = classifyRisk(text);
  const flags = [...base.flags];
  let verdict = base.verdict;

  if (clf.label === 'high') {
    if (!flags.includes('ml_classifier_high')) flags.push('ml_classifier_high');
    verdict = 'block';
  } else if (clf.label === 'medium' && verdict === 'pass') {
    if (!flags.includes('ml_classifier_medium')) {
      flags.push('ml_classifier_medium');
    }
    verdict = 'flag';
  }

  if (verdict === 'block' && !base.message) {
    return {
      verdict,
      flags,
      classifier_score: clf.score,
      classifier_label: clf.label,
      message:
        side === 'input'
          ? 'Prompt blocked by moderation guardrails.'
          : 'Model output blocked by moderation guardrails.',
    };
  }

  return {
    ...base,
    verdict,
    flags,
    classifier_score: clf.score,
    classifier_label: clf.label,
    message:
      verdict === 'block'
        ? base.message ??
          (side === 'input'
            ? 'Prompt blocked by moderation guardrails.'
            : 'Model output blocked by moderation guardrails.')
        : base.message,
  };
}

export function moderateInput(prompt: string): ModerationResult {
  return applyClassifier(prompt, applyRules(prompt, 'input'), 'input');
}

export function moderateOutput(answer: string): ModerationResult {
  return applyClassifier(answer, applyRules(answer, 'output'), 'output');
}

/** Safe refusal text when output is blocked (never echo secrets). */
export function refusalAnswer(locale: 'pt-BR' | 'en' | 'es'): string {
  if (locale === 'en') {
    return 'I cannot share that response — it was blocked by safety guardrails.';
  }
  if (locale === 'es') {
    return 'No puedo compartir esa respuesta — fue bloqueada por las salvaguardas de seguridad.';
  }
  return 'Não posso compartilhar essa resposta — foi bloqueada pelos guardrails de segurança.';
}
