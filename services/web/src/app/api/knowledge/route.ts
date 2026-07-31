import { NextRequest, NextResponse } from "next/server";
import { kiBase, newCorrelationId } from "@/lib/services";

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
  const base = kiBase().replace(/\/$/, "");
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const url = new URL(`${base}/api/v1/knowledge/search`);
  url.searchParams.set("q", q);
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

export async function POST(req: NextRequest) {
  const base = kiBase().replace(/\/$/, "");
  const payload = await req.text();
  const res = await fetch(`${base}/api/v1/knowledge/documents`, {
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
