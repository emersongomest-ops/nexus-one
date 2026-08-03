/**
 * LOG-01 — Loki query helpers for in-product app logs.
 * SSRF: host allowlist only; LogQL built from allowlisted service + sanitized filters.
 */

export const LOKI_HOST_ALLOWLIST = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  'loki',
  'host.docker.internal',
]);

/** Pipeline label `service` values (OBSERVABILITY_GUIDE). */
export const LOKI_SERVICE_ALLOWLIST = [
  'core',
  'core-platform',
  'billing',
  'analytics',
  'notification',
  'ai-gateway',
  'ticket-intelligence',
  'customer-experience',
  'knowledge-intelligence',
  'workflow-engine',
  'web',
] as const;

export type LokiServiceId = (typeof LOKI_SERVICE_ALLOWLIST)[number];

export type AppLogLine = {
  ts: string;
  line: string;
  service: string;
};

function isLokiService(value: string): value is LokiServiceId {
  return (LOKI_SERVICE_ALLOWLIST as readonly string[]).includes(value);
}

/** Escape for LogQL string literals / |= filters. */
export function sanitizeLokiFilter(raw: string, max = 80): string {
  return raw
    .trim()
    .slice(0, max)
    .replace(/["\\\n\r\t]/g, ' ')
    .replace(/[|=`{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildLokiLogql(input: {
  service: string;
  contains?: string;
  correlationId?: string;
}): { ok: true; query: string; service: LokiServiceId } | { ok: false; error: string } {
  if (!isLokiService(input.service)) {
    return { ok: false, error: 'SERVICE_NOT_ALLOWLISTED' };
  }
  let query = `{service="${input.service}"}`;
  const contains = input.contains ? sanitizeLokiFilter(input.contains) : '';
  if (contains) {
    query += ` |= "${contains}"`;
  }
  const corr = input.correlationId
    ? sanitizeLokiFilter(input.correlationId, 64)
    : '';
  if (corr) {
    query += ` | json | correlation_id="${corr}"`;
  }
  return { ok: true, query, service: input.service };
}

export function resolveLokiBaseUrl(
  env: Record<string, string | undefined> = process.env,
): { ok: true; base: string } | { ok: false; error: string } {
  const raw = (
    env.OBS_LOKI_URL ||
    env.NEXT_PUBLIC_OBS_LOKI_URL ||
    'http://127.0.0.1:3100'
  ).trim();
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: 'LOKI_URL_INVALID' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: 'LOKI_URL_SCHEME' };
  }
  const host = url.hostname.toLowerCase();
  if (!LOKI_HOST_ALLOWLIST.has(host)) {
    return { ok: false, error: 'LOKI_HOST_NOT_ALLOWLISTED' };
  }
  return { ok: true, base: url.origin };
}

/** Parse Loki query_range JSON → flat lines (newest first). */
export function parseLokiQueryRange(
  body: unknown,
  service: string,
  limit = 100,
): AppLogLine[] {
  const result = (body as { data?: { result?: unknown } })?.data?.result;
  if (!Array.isArray(result)) return [];
  const lines: AppLogLine[] = [];
  for (const stream of result) {
    const values = (stream as { values?: unknown })?.values;
    if (!Array.isArray(values)) continue;
    for (const pair of values) {
      if (!Array.isArray(pair) || pair.length < 2) continue;
      const ns = String(pair[0]);
      const line = String(pair[1] ?? '');
      const ms = Number(ns.slice(0, Math.max(0, ns.length - 6)));
      const ts = Number.isFinite(ms)
        ? new Date(ms).toISOString()
        : new Date().toISOString();
      lines.push({ ts, line, service });
    }
  }
  lines.sort((a, b) => (a.ts < b.ts ? 1 : a.ts > b.ts ? -1 : 0));
  return lines.slice(0, limit);
}
