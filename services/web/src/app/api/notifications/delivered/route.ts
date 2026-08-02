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
  if (auth) headers.Authorization = auth;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  return headers;
}

/** ADR-NX-025 — recent sink deliveries. */
export async function GET(req: NextRequest) {
  const base = notificationBase().replace(/\/$/, "");
  const limit = req.nextUrl.searchParams.get("limit") ?? "40";
  const url = new URL(`${base}/api/v1/notifications/delivered`);
  url.searchParams.set("limit", limit);
  const res = await fetch(url, {
    headers: upstreamHeaders(req),
    cache: "no-store",
  });
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
