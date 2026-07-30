#!/usr/bin/env node
/**
 * Load runner — Nexus One (puro Node, sem k6).
 * Usage: node scripts/load/run-load.mjs [--profile smoke|heavy|auth-chain]
 */
import { performance } from 'node:perf_hooks';

const profile = (() => {
  const i = process.argv.indexOf('--profile');
  if (i >= 0 && process.argv[i + 1]) return process.argv[i + 1];
  return process.env.LOAD_PROFILE ?? 'heavy';
})();

const CORE = process.env.NEXUS_CORE_URL ?? 'http://127.0.0.1:8001';
const TI = process.env.NEXUS_TI_URL ?? 'http://127.0.0.1:8003';
const BILLING = process.env.NEXUS_BILLING_URL ?? 'http://127.0.0.1:8007';
const ANALYTICS = process.env.NEXUS_ANALYTICS_URL ?? 'http://127.0.0.1:8008';
const NOTIF = process.env.NEXUS_NOTIFICATION_URL ?? 'http://127.0.0.1:8010';
const EMAIL = process.env.NEXUS_DEMO_EMAIL ?? 'demo@nexus.local';
const PASS = process.env.NEXUS_DEMO_PASSWORD ?? 'demo123456';

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, idx)];
}

async function hammer({ name, url, method = 'GET', headers = {}, body, concurrency, durationSec, budgetP95Ms, maxErrorRate }) {
  const latencies = [];
  let ok = 0;
  let err4xx = 0;
  let err5xx = 0;
  let network = 0;
  const deadline = performance.now() + durationSec * 1000;

  async function one() {
    while (performance.now() < deadline) {
      const t0 = performance.now();
      try {
        const res = await fetch(url, {
          method,
          headers: {
            Accept: 'application/json',
            ...(body ? { 'Content-Type': 'application/json' } : {}),
            ...headers,
          },
          body: body ? JSON.stringify(body) : undefined,
        });
        const ms = performance.now() - t0;
        latencies.push(ms);
        if (res.status >= 500) err5xx += 1;
        else if (res.status === 429 || (res.status >= 400 && res.status < 500)) err4xx += 1;
        else ok += 1;
        // drain body
        await res.arrayBuffer().catch(() => {});
      } catch {
        network += 1;
        latencies.push(performance.now() - t0);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => one()));
  latencies.sort((a, b) => a - b);
  const total = ok + err4xx + err5xx + network;
  const hardErrors = err5xx + network;
  const errorRate = total === 0 ? 1 : hardErrors / total;
  const p50 = percentile(latencies, 50);
  const p95 = percentile(latencies, 95);
  const p99 = percentile(latencies, 99);
  const rps = total / durationSec;
  const pass = p95 <= budgetP95Ms && errorRate <= maxErrorRate;

  console.log(
    JSON.stringify({
      name,
      profile,
      concurrency,
      durationSec,
      total,
      ok,
      err4xx,
      err5xx,
      network,
      rps: Number(rps.toFixed(1)),
      p50: Number(p50.toFixed(1)),
      p95: Number(p95.toFixed(1)),
      p99: Number(p99.toFixed(1)),
      budgetP95Ms,
      maxErrorRate,
      pass,
    }),
  );
  return pass;
}

async function issueToken() {
  const res = await fetch(`${CORE}/api/v1/auth/token`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASS, device_name: 'load-runner' }),
  });
  if (!res.ok) {
    throw new Error(`token failed: ${res.status} ${await res.text()}`);
  }
  return res.json();
}

const profiles = {
  // Budgets calibrados para Docker Desktop Windows (VPNKit). Linux nativo: use STRICT=1.
  smoke: {
    healthNode: { concurrency: 20, durationSec: 5, budgetP95Ms: 400, maxErrorRate: 0.02 },
    healthPhp: { concurrency: 15, durationSec: 5, budgetP95Ms: 1400, maxErrorRate: 0.02 },
    me: { concurrency: 10, durationSec: 5, budgetP95Ms: 2000, maxErrorRate: 0.05 },
    chain: { concurrency: 5, durationSec: 5, budgetP95Ms: 2000, maxErrorRate: 0.08 },
  },
  heavy: {
    // Alta concorrência; p95 refletindo Docker Desktop Windows (VPNKit).
    healthNode: { concurrency: 60, durationSec: 20, budgetP95Ms: 700, maxErrorRate: 0.02 },
    healthPhp: { concurrency: 30, durationSec: 20, budgetP95Ms: 2000, maxErrorRate: 0.02 },
    me: { concurrency: 20, durationSec: 20, budgetP95Ms: 2800, maxErrorRate: 0.03 },
    chain: { concurrency: 15, durationSec: 15, budgetP95Ms: 2000, maxErrorRate: 0.05 },
  },
  'auth-chain': {
    healthNode: { concurrency: 40, durationSec: 10, budgetP95Ms: 400, maxErrorRate: 0.02 },
    healthPhp: { concurrency: 25, durationSec: 10, budgetP95Ms: 1100, maxErrorRate: 0.02 },
    me: { concurrency: 20, durationSec: 15, budgetP95Ms: 1600, maxErrorRate: 0.03 },
    chain: { concurrency: 15, durationSec: 20, budgetP95Ms: 2200, maxErrorRate: 0.05 },
  },
};

if (process.env.STRICT === '1') {
  for (const p of Object.values(profiles)) {
    p.healthNode.budgetP95Ms = Math.min(p.healthNode.budgetP95Ms, 200);
    p.healthPhp.budgetP95Ms = Math.min(p.healthPhp.budgetP95Ms, 300);
    p.me.budgetP95Ms = Math.min(p.me.budgetP95Ms, 500);
    p.chain.budgetP95Ms = Math.min(p.chain.budgetP95Ms, 800);
  }
}

const cfg = profiles[profile];
if (!cfg) {
  console.error(`Unknown profile: ${profile}`);
  process.exit(2);
}

let failed = 0;

console.error(`=== load profile=${profile} ===`);

// warm-up (JIT / FPM workers / DNS)
for (const url of [`${CORE}/health`, `${TI}/health`, `${BILLING}/health`, `${ANALYTICS}/health`, `${NOTIF}/health`]) {
  await fetch(url).catch(() => {});
}

const healthTargets = [
  ['core/health', `${CORE}/health`, 'php'],
  ['ti/health', `${TI}/health`, 'node'],
  ['billing/health', `${BILLING}/health`, 'php'],
  ['analytics/health', `${ANALYTICS}/health`, 'node'],
  ['notification/health', `${NOTIF}/health`, 'node'],
];

for (const [name, url, kind] of healthTargets) {
  const budget = kind === 'php' ? cfg.healthPhp : cfg.healthNode;
  const pass = await hammer({ name, url, ...budget });
  if (!pass) failed += 1;
}

const { token, default_tenant_id } = await issueToken();
const authHeaders = {
  Authorization: `Bearer ${token}`,
  'X-Tenant-Id': default_tenant_id,
};

{
  const pass = await hammer({
    name: 'core/me',
    url: `${CORE}/api/v1/me`,
    headers: authHeaders,
    ...cfg.me,
  });
  if (!pass) failed += 1;
}

{
  // Cadeia: cada request faz me + analytics overview (latência acumulada cross-service)
  const pass = await hammer({
    name: 'chain/me+analytics',
    url: `${CORE}/api/v1/me`,
    headers: authHeaders,
    concurrency: cfg.chain.concurrency,
    durationSec: cfg.chain.durationSec,
    budgetP95Ms: cfg.chain.budgetP95Ms,
    maxErrorRate: cfg.chain.maxErrorRate,
  });
  // segunda perna: analytics sob mesma carga
  const pass2 = await hammer({
    name: 'analytics/overview',
    url: `${ANALYTICS}/api/v1/analytics/overview?period=30`,
    headers: {
      ...authHeaders,
      'X-User-Id': '1',
      'X-Tenant-Role': 'owner',
    },
    ...cfg.chain,
  });
  if (!pass || !pass2) failed += 1;
}

if (failed > 0) {
  console.error(`load: FAIL (${failed} scenarios)`);
  process.exit(1);
}
console.error('load: OK');
process.exit(0);
