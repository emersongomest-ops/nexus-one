import { NextRequest, NextResponse } from "next/server";
import { kiBase, newCorrelationId } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function upstreamHeaders(req: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-Correlation-Id":
      req.headers.get("x-correlation-id") ?? newCorrelationId(),
  };
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  const user = req.headers.get("x-user-id");
  if (auth) headers.Authorization = auth;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  if (user) headers["X-User-Id"] = user;
  return headers;
}

/** Proxy → KI POST /api/v1/knowledge/context (ADR-NX-009). */
export async function POST(req: NextRequest) {
  const base = kiBase().replace(/\/$/, "");
  const payload = await req.text();
  const res = await fetch(`${base}/api/v1/knowledge/context`, {
    method: "POST",
    headers: upstreamHeaders(req),
    body: payload,
    cache: "no-store",
  });
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
