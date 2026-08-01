import { NextRequest, NextResponse } from "next/server";
import { aiGatewayBase, newCorrelationId } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const base = aiGatewayBase().replace(/\/$/, "");
  const payload = await req.text();
  const headers: Record<string, string> = {
    Accept: "text/event-stream",
    "Content-Type": req.headers.get("content-type") ?? "application/json",
    "X-Correlation-Id":
      req.headers.get("x-correlation-id") ?? newCorrelationId(),
  };
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  if (auth) headers.Authorization = auth;
  if (tenant) headers["X-Tenant-Id"] = tenant;

  const res = await fetch(`${base}/api/v1/ai/completions/stream`, {
    method: "POST",
    headers,
    body: payload,
    cache: "no-store",
  });

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("text/event-stream")) {
    const body = await res.text();
    return new NextResponse(body, {
      status: res.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  }

  return new NextResponse(res.body, {
    status: res.status,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Correlation-Id":
        res.headers.get("x-correlation-id") ?? headers["X-Correlation-Id"],
    },
  });
}
