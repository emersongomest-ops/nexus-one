import { NextRequest, NextResponse } from "next/server";
import {
  SATELLITE_PROBES,
  newCorrelationId,
  type SatelliteProbe,
} from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  try {
    const health = await timedFetch(`${base}${probe.healthPath}`, {
      headers: { Accept: "application/json" },
    });

    if (!probe.samplePath || !token || !tenantId) {
      return {
        id: probe.id,
        healthOk: health.res.ok,
        healthMs: health.ms,
        healthStatus: health.res.status,
        sampleOk: null,
        sampleStatus: null,
        sampleMs: null,
        error: health.res.ok ? null : `health ${health.res.status}`,
      };
    }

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
      healthOk: health.res.ok,
      healthMs: health.ms,
      healthStatus: health.res.status,
      sampleOk: sample.res.ok,
      sampleStatus: sample.res.status,
      sampleMs: sample.ms,
      error: sample.res.ok ? null : `sample ${sample.res.status}`,
    };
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
