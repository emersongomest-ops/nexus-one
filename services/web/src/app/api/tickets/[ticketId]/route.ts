import { NextRequest, NextResponse } from "next/server";
import { newCorrelationId, ticketIntelligenceBase } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ ticketId: string }> };

function upstreamHeaders(req: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Correlation-Id":
      req.headers.get("x-correlation-id") ?? newCorrelationId(),
  };
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  const contentType = req.headers.get("content-type");
  if (auth) headers.Authorization = auth;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  if (contentType) headers["Content-Type"] = contentType;
  return headers;
}

export async function GET(req: NextRequest, context: RouteContext) {
  const { ticketId } = await context.params;
  const base = ticketIntelligenceBase().replace(/\/$/, "");
  const res = await fetch(
    `${base}/api/v1/tickets/${encodeURIComponent(ticketId)}`,
    {
      headers: upstreamHeaders(req),
      cache: "no-store",
    },
  );
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const { ticketId } = await context.params;
  const base = ticketIntelligenceBase().replace(/\/$/, "");
  const payload = await req.text();
  const res = await fetch(
    `${base}/api/v1/tickets/${encodeURIComponent(ticketId)}`,
    {
      method: "PATCH",
      headers: upstreamHeaders(req),
      body: payload,
      cache: "no-store",
    },
  );
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
