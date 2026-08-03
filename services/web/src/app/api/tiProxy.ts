import { NextRequest, NextResponse } from "next/server";
import { newCorrelationId, ticketIntelligenceBase } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function tiUpstreamHeaders(req: NextRequest): Record<string, string> {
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

export async function proxyToTicketIntelligence(
  req: NextRequest,
  path: string,
  init?: { method?: string; body?: string | null },
): Promise<NextResponse> {
  const base = ticketIntelligenceBase().replace(/\/$/, "");
  const method = init?.method ?? req.method;
  const res = await fetch(`${base}${path}`, {
    method,
    headers: tiUpstreamHeaders(req),
    body: init?.body === undefined ? undefined : init.body,
    cache: "no-store",
  });
  if (res.status === 204) {
    return new NextResponse(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}
