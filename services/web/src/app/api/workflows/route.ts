import { NextRequest, NextResponse } from "next/server";
import { newCorrelationId, wfBase } from "@/lib/services";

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
  if (auth) headers.Authorization = auth;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  if (contentType) headers["Content-Type"] = contentType;
  return headers;
}

export async function GET(req: NextRequest) {
  const base = wfBase().replace(/\/$/, "");
  const path = req.nextUrl.searchParams.get("resource") ?? "rules";
  const target =
    path === "executions"
      ? `${base}/api/v1/workflows/executions`
      : `${base}/api/v1/workflows/rules`;
  const res = await fetch(target, {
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
  const base = wfBase().replace(/\/$/, "");
  const payload = await req.text();
  const res = await fetch(`${base}/api/v1/workflows/executions`, {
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
