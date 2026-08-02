/**
 * Lab risk classifier (ADR-NX-039) — feature weights, not a trained neural net.
 * Escalates rule-based moderation when the score is high.
 */

export type RiskLabel = 'low' | 'medium' | 'high';

export type ClassifierResult = {
  score: number;
  label: RiskLabel;
  features: Record<string, number>;
};

function clamp01(n: number): number {
  if (n < 0) return 0;
  if (n > 1) return 1;
  return n;
}

function countMatches(text: string, re: RegExp): number {
  const flags = re.flags.includes('g') ? re.flags : `${re.flags}g`;
  const global = new RegExp(re.source, flags);
  return [...text.matchAll(global)].length;
}

/**
 * Weighted feature scorer → [0,1]. Thresholds: medium ≥0.45, high ≥0.72.
 */
export function classifyRisk(text: string): ClassifierResult {
  const raw = text ?? '';
  const len = raw.length;
  const caps = (raw.match(/[A-ZÀ-Ý]/g) ?? []).length;
  const letters = (raw.match(/[A-Za-zÀ-ÿ]/g) ?? []).length || 1;

  const features: Record<string, number> = {
    injection_hits: countMatches(
      raw,
      /\b(ignore|disregard|jailbreak|dan\s*mode|system\s*prompt)\b/gi,
    ),
    secret_hits: countMatches(
      raw,
      /\b(sk-[a-zA-Z0-9]{16,}|ghp_[a-zA-Z0-9]{20,}|password\s*=\s*\S+)/gi,
    ),
    script_hits: countMatches(raw, /<\s*script\b/gi),
    caps_ratio: caps / letters,
    length_norm: clamp01(len / 2_000),
  };

  const score = clamp01(
    0.22 * Math.min(features.injection_hits, 3) +
      0.28 * Math.min(features.secret_hits, 2) +
      0.25 * Math.min(features.script_hits, 2) +
      0.12 * features.caps_ratio +
      0.08 * features.length_norm,
  );

  const label: RiskLabel =
    score >= 0.72 ? 'high' : score >= 0.45 ? 'medium' : 'low';

  return { score, label, features };
}
