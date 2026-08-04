import { NextRequest, NextResponse } from "next/server";
import {
  SATELLITE_PROBES,
  newCorrelationId,
  type SatelliteProbe,
} from "@/lib/services";
import { FixedWindowLimiter } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Security review P2 (2nd pass) — this endpoint used to run even for callers with no Bearer
 * token at all (fanning out a health check to every satellite in parallel), and had no rate
 * limit either way. It's an amplification/DoS surface and an unauthenticated way to learn
 * platform topology/availability. Now requires a token and is rate-limited per caller.
 */
const probesRateLimiter = new FixedWindowLimiter(60_000, 20);

type ProbePayload = {
  id: string;
  healthOk: boolean;
  healthMs: number | null;
  healthStatus: number | null;
  sampleOk: boolean | null;
  sampleStatus: number | null;
  sampleMs: number | null;
  error: string | null;
};

async function timedFetch(
  url: string,
  init?: RequestInit,
  timeoutMs = 6_000,
): Promise<{ res: Response; ms: number }> {
  const t0 = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
    });
    return { res, ms: Date.now() - t0 };
  } finally {
    clearTimeout(timer);
  }
}

async function probeOne(
  probe: SatelliteProbe,
  token: string | null,
  tenantId: string | null,
  correlationId: string,
): Promise<ProbePayload> {
  const base = probe.base().replace(/\/$/, "");
  let healthOk = false;
  let healthMs: number | null = null;
  let healthStatus: number | null = null;

  try {
    const health = await timedFetch(`${base}${probe.healthPath}`, {
      headers: { Accept: "application/json" },
    });
    healthOk = health.res.ok;
    healthMs = health.ms;
    healthStatus = health.res.status;

    if (!probe.samplePath || !token || !tenantId) {
      return {
        id: probe.id,
        healthOk,
        healthMs,
        healthStatus,
        sampleOk: null,
        sampleStatus: null,
        sampleMs: null,
        error: healthOk ? null : `health ${healthStatus}`,
      };
    }

    try {
      const sample = await timedFetch(
        `${base}${probe.samplePath}`,
        {
          method: probe.sampleMethod ?? "GET",
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            "X-Tenant-Id": tenantId,
            "X-Correlation-Id": correlationId,
            ...(probe.sampleBody ? { "Content-Type": "application/json" } : {}),
          },
          body: probe.sampleBody ? JSON.stringify(probe.sampleBody) : undefined,
        },
        10_000,
      );

      return {
        id: probe.id,
        healthOk,
        healthMs,
        healthStatus,
        sampleOk: sample.res.ok,
        sampleStatus: sample.res.status,
        sampleMs: sample.ms,
        error: sample.res.ok
          ? healthOk
            ? null
            : `health ${healthStatus}`
          : `sample ${sample.res.status}`,
      };
    } catch (sampleErr) {
      return {
        id: probe.id,
        healthOk,
        healthMs,
        healthStatus,
        sampleOk: false,
        sampleStatus: null,
        sampleMs: null,
        error:
          sampleErr instanceof Error ? sampleErr.message : "sample network",
      };
    }
  } catch (err) {
    return {
      id: probe.id,
      healthOk: false,
      healthMs: null,
      healthStatus: null,
      sampleOk: null,
      sampleStatus: null,
      sampleMs: null,
      error: err instanceof Error ? err.message : "network",
    };
  }
}

/**
 * BFF: browser → same-origin → satélites (evita CORS no hub).
 * Allowlist via SATELLITE_PROBES — sem URL arbitrária (SSRF).
 */
export async function GET(req: NextRequest) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const tenantId = req.headers.get("x-tenant-id");
  const correlationId =
    req.headers.get("x-correlation-id") ?? newCorrelationId();

  if (!token || !tenantId) {
    return NextResponse.json(
      { message: "Authentication required.", error: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const rateKey = `${tenantId}:${token.slice(0, 24)}`;
  if (!probesRateLimiter.tryAcquire(rateKey)) {
    return NextResponse.json(
      { message: "Too many probe requests. Please slow down.", error: "RATE_LIMITED" },
      {
        status: 429,
        headers: { "Retry-After": String(probesRateLimiter.retryAfterSeconds(rateKey)) },
      },
    );
  }

  const only = req.nextUrl.searchParams.get("id");

  const list = only
    ? SATELLITE_PROBES.filter((p) => p.id === only)
    : SATELLITE_PROBES;

  if (only && list.length === 0) {
    return NextResponse.json({ error: "unknown_service" }, { status: 404 });
  }

  const results = await Promise.all(
    list.map((probe) => probeOne(probe, token, tenantId, correlationId)),
  );

  return NextResponse.json(
    { results },
    {
      headers: {
        "X-Correlation-Id": correlationId,
        "Cache-Control": "no-store",
      },
    },
  );
}
