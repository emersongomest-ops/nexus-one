#!/usr/bin/env node
/**
 * Load runner — Nexus One (puro Node, sem k6).
 * Usage: node scripts/load/run-load.mjs [--profile smoke|heavy|auth-chain|scale-10k]
 *
 * scale-10k: ramp stages (500 → 2k → 5k → 10k). Limite lab:
 *   SCALE_10K_MAX_VU=2000  (para no stage cujo concurrency > max)
 */
import { performance } from 'node:perf_hooks';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
const AIG = process.env.NEXUS_AIG_URL ?? 'http://127.0.0.1:8005';
const CX = process.env.NEXUS_CX_URL ?? 'http://127.0.0.1:8002';
const KI = process.env.NEXUS_KI_URL ?? 'http://127.0.0.1:8004';
const WF = process.env.NEXUS_WF_URL ?? 'http://127.0.0.1:8006';
const EMAIL = process.env.NEXUS_DEMO_EMAIL ?? 'demo@nexus.local';
const PASS = process.env.NEXUS_DEMO_PASSWORD ?? 'demo123456';
const MAX_VU = Number(process.env.SCALE_10K_MAX_VU ?? 0) || null;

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

  const row = {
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
  };
  console.log(JSON.stringify(row));
  return { pass, row };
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
  smoke: {
    healthNode: { concurrency: 20, durationSec: 5, budgetP95Ms: 700, maxErrorRate: 0.02 },
    healthPhp: { concurrency: 15, durationSec: 5, budgetP95Ms: 1800, maxErrorRate: 0.02 },
    me: { concurrency: 10, durationSec: 5, budgetP95Ms: 2000, maxErrorRate: 0.05 },
    chain: { concurrency: 5, durationSec: 5, budgetP95Ms: 4000, maxErrorRate: 0.08 },
  },
  heavy: {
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

/** Ramp stages — budgets lab Win Docker (VPNKit, p95 ruidoso). STRICT=1 aperta p/ Linux. */
const scale10kStages = [
  { label: 'ramp-500', concurrency: 500, durationSec: 12, budgetP95Ms: 8000, maxErrorRate: 0.08 },
  { label: 'ramp-2k', concurrency: 2000, durationSec: 12, budgetP95Ms: 15000, maxErrorRate: 0.1 },
  { label: 'ramp-5k', concurrency: 5000, durationSec: 10, budgetP95Ms: 25000, maxErrorRate: 0.15 },
  { label: 'ramp-10k', concurrency: 10000, durationSec: 10, budgetP95Ms: 40000, maxErrorRate: 0.2 },
];

if (process.env.STRICT === '1') {
  for (const p of Object.values(profiles)) {
    p.healthNode.budgetP95Ms = Math.min(p.healthNode.budgetP95Ms, 200);
    p.healthPhp.budgetP95Ms = Math.min(p.healthPhp.budgetP95Ms, 300);
    p.me.budgetP95Ms = Math.min(p.me.budgetP95Ms, 500);
    p.chain.budgetP95Ms = Math.min(p.chain.budgetP95Ms, 800);
  }
  for (const s of scale10kStages) {
    s.budgetP95Ms = Math.min(s.budgetP95Ms, Math.max(300, s.concurrency / 10));
    s.maxErrorRate = Math.min(s.maxErrorRate, 0.05);
  }
}

const healthTargets = [
  ['core/health', `${CORE}/health`, 'php'],
  ['ti/health', `${TI}/health`, 'node'],
  ['billing/up', `${BILLING}/up`, 'php'],
  ['analytics/health', `${ANALYTICS}/health`, 'node'],
  ['notification/health', `${NOTIF}/health`, 'node'],
  ['aig/health', `${AIG}/health`, 'node'],
  ['cx/health', `${CX}/health`, 'node'],
  ['ki/health', `${KI}/health`, 'node'],
  ['wf/health', `${WF}/health`, 'node'],
];

const reportRows = [];
let failed = 0;

console.error(`=== load profile=${profile} ===`);

for (const url of healthTargets.map(([, u]) => u)) {
  await fetch(url).catch(() => {});
}

if (profile === 'scale-10k') {
  // Martela health Node mais leve (AIG) em ramp — evita saturar php-fpm no Core
  const targetUrl = `${AIG}/health`;
  for (const stage of scale10kStages) {
    if (MAX_VU != null && stage.concurrency > MAX_VU) {
      console.error(
        JSON.stringify({
          skipped: true,
          reason: `SCALE_10K_MAX_VU=${MAX_VU}`,
          stage: stage.label,
          concurrency: stage.concurrency,
        }),
      );
      reportRows.push({
        stage: stage.label,
        skipped: true,
        maxVu: MAX_VU,
      });
      break;
    }
    console.error(`--- stage ${stage.label} vu=${stage.concurrency} ---`);
    const { pass, row } = await hammer({
      name: `scale/${stage.label}/aig-health`,
      url: targetUrl,
      concurrency: stage.concurrency,
      durationSec: stage.durationSec,
      budgetP95Ms: stage.budgetP95Ms,
      maxErrorRate: stage.maxErrorRate,
    });
    reportRows.push({ stage: stage.label, ...row });
    if (!pass) {
      failed += 1;
      console.error(`stage FAIL ${stage.label} — parar ramp (corrigir antes de subir)`);
      break;
    }
  }

  const outDir = join(dirname(fileURLToPath(import.meta.url)), '../../docs/performance');
  try {
    mkdirSync(outDir, { recursive: true });
    const outFile = join(outDir, 'scale-10k-last-report.json');
    writeFileSync(
      outFile,
      JSON.stringify({ at: new Date().toISOString(), profile, maxVu: MAX_VU, rows: reportRows }, null, 2),
    );
    console.error(`report: ${outFile}`);
  } catch (e) {
    console.error(`report write skipped: ${e.message}`);
  }
} else {
  const cfg = profiles[profile];
  if (!cfg) {
    console.error(`Unknown profile: ${profile}`);
    process.exit(2);
  }

  for (const [name, url, kind] of healthTargets) {
    const budget = kind === 'php' ? cfg.healthPhp : cfg.healthNode;
    const { pass } = await hammer({ name, url, ...budget });
    if (!pass) failed += 1;
  }

  const { token, default_tenant_id } = await issueToken();
  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'X-Tenant-Id': default_tenant_id,
  };

  {
    const { pass } = await hammer({
      name: 'core/me',
      url: `${CORE}/api/v1/me`,
      headers: authHeaders,
      ...cfg.me,
    });
    if (!pass) failed += 1;
  }

  {
    const { pass } = await hammer({
      name: 'chain/me+analytics',
      url: `${CORE}/api/v1/me`,
      headers: authHeaders,
      concurrency: cfg.chain.concurrency,
      durationSec: cfg.chain.durationSec,
      budgetP95Ms: cfg.chain.budgetP95Ms,
      maxErrorRate: cfg.chain.maxErrorRate,
    });
    const { pass: pass2 } = await hammer({
      name: 'analytics/overview',
      url: `${ANALYTICS}/api/v1/analytics/overview?period=30`,
      headers: authHeaders,
      ...cfg.chain,
    });
    if (!pass || !pass2) failed += 1;
  }
}

if (failed > 0) {
  console.error(`load: FAIL (${failed} scenarios)`);
  process.exit(1);
}
console.error('load: OK');
process.exit(0);
