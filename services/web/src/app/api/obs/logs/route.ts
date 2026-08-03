import { NextRequest, NextResponse } from "next/server";
import {
  buildLokiLogql,
  parseLokiQueryRange,
  resolveLokiBaseUrl,
} from "@/lib/lokiLogs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * LOG-01 — BFF → Loki query_range (host + service allowlists; no user URL).
 * Requires Authorization (product gate); Loki itself is lab-local.
 */
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (!auth?.startsWith("Bearer ")) {
    return NextResponse.json(
      { message: "Unauthorized", error: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const service = req.nextUrl.searchParams.get("service") ?? "";
  const contains = req.nextUrl.searchParams.get("contains") ?? undefined;
  const correlationId =
    req.nextUrl.searchParams.get("correlation_id") ?? undefined;
  const limitRaw = Number(req.nextUrl.searchParams.get("limit") ?? 50);
  const limit = Number.isFinite(limitRaw)
    ? Math.max(1, Math.min(200, limitRaw))
    : 50;

  const built = buildLokiLogql({ service, contains, correlationId });
  if (!built.ok) {
    return NextResponse.json(
      { message: "Service not allowlisted", error: built.error },
      { status: 422 },
    );
  }

  const base = resolveLokiBaseUrl();
  if (!base.ok) {
    return NextResponse.json(
      { message: "Loki URL not allowlisted", error: base.error },
      { status: 503 },
    );
  }

  const endNs = `${Date.now()}000000`;
  const startNs = `${Date.now() - 60 * 60 * 1000}000000`;
  const url = new URL(`${base.base}/loki/api/v1/query_range`);
  url.searchParams.set("query", built.query);
  url.searchParams.set("start", startNs);
  url.searchParams.set("end", endNs);
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("direction", "backward");

  let upstream: Response;
  try {
    upstream = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    return NextResponse.json(
      {
        message: "Loki unreachable — start compose --profile obs",
        error: "LOKI_UNREACHABLE",
        query: built.query,
      },
      { status: 503 },
    );
  }

  const raw = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    return NextResponse.json(
      {
        message: "Loki query failed",
        error: "LOKI_ERROR",
        status: upstream.status,
        query: built.query,
      },
      { status: 502 },
    );
  }

  const data = parseLokiQueryRange(raw, built.service, limit);
  return NextResponse.json(
    {
      query: built.query,
      service: built.service,
      data,
      meta: { limit, count: data.length },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
