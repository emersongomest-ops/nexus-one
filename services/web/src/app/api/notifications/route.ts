import { NextRequest, NextResponse } from "next/server";
import { newCorrelationId, notificationBase } from "@/lib/services";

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
  const contentType = req.headers.get("content-type");
  const idem = req.headers.get("idempotency-key");
  if (auth) headers.Authorization = auth;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  if (contentType) headers["Content-Type"] = contentType;
  if (idem) headers["Idempotency-Key"] = idem;
  return headers;
}

export async function GET(req: NextRequest) {
  const base = notificationBase().replace(/\/$/, "");
  const res = await fetch(`${base}/api/v1/notifications/outbox`, {
    headers: upstreamHeaders(req),
    cache: "no-store",
  });
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  const base = notificationBase().replace(/\/$/, "");
  const payload = await req.text();
  const res = await fetch(`${base}/api/v1/notifications/enqueue`, {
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
