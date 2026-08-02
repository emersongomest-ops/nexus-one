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
      : path === "catalog"
        ? `${base}/api/v1/workflows/catalog`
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
  const resource = req.nextUrl.searchParams.get("resource") ?? "executions";
  const payload = await req.text();
  const target =
    resource === "rules"
      ? `${base}/api/v1/workflows/rules`
      : `${base}/api/v1/workflows/executions`;
  const res = await fetch(target, {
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

export async function PATCH(req: NextRequest) {
  const base = wfBase().replace(/\/$/, "");
  const id = req.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { message: "id query required.", error: "VALIDATION_ERROR" },
      { status: 422 },
    );
  }
  const payload = await req.text();
  const res = await fetch(
    `${base}/api/v1/workflows/rules/${encodeURIComponent(id)}`,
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

export async function DELETE(req: NextRequest) {
  const base = wfBase().replace(/\/$/, "");
  const id = req.nextUrl.searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json(
      { message: "id query required.", error: "VALIDATION_ERROR" },
      { status: 422 },
    );
  }
  const res = await fetch(
    `${base}/api/v1/workflows/rules/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: upstreamHeaders(req),
      cache: "no-store",
    },
  );
  const body = await res.text();
  return new NextResponse(body || null, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
