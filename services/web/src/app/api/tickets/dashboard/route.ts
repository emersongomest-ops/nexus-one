import { NextRequest, NextResponse } from "next/server";
import { newCorrelationId, ticketIntelligenceBase } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function upstreamHeaders(req: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Correlation-Id":
      req.headers.get("x-correlation-id") ?? newCorrelationId(),
  };
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  if (auth) headers.Authorization = auth;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  return headers;
}

/** BFF ticket SLA dashboard (RN-TI-004). */
export async function GET(req: NextRequest) {
  const base = ticketIntelligenceBase().replace(/\/$/, "");
  const res = await fetch(`${base}/api/v1/tickets/dashboard`, {
    headers: upstreamHeaders(req),
    cache: "no-store",
  });
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
