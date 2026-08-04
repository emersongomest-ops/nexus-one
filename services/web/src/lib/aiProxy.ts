import { NextRequest, NextResponse } from "next/server";
import { aiGatewayBase, newCorrelationId } from "@/lib/services";

export async function proxyAi(
  req: NextRequest,
  path: string,
  init?: { method?: string; body?: string | null },
): Promise<NextResponse> {
  const base = aiGatewayBase().replace(/\/$/, "");
  const method = init?.method ?? req.method;
  const headers: Record<string, string> = {
    Accept: "application/json",
    "X-Correlation-Id":
      req.headers.get("x-correlation-id") ?? newCorrelationId(),
  };
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  if (auth) headers.Authorization = auth;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  if (init?.body != null) {
    headers["Content-Type"] =
      req.headers.get("content-type") ?? "application/json";
  }

  // Security review P2 (2nd pass) — this fetch had no timeout; a slow/hung ai-gateway response
  // would hold a BFF worker indefinitely. These are metadata calls (list/create/delete
  // conversations), not the streaming completion, so a moderate bound is safe.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: init?.body === undefined ? undefined : init.body,
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (err) {
    if ((err as { name?: string }).name === "AbortError") {
      return NextResponse.json(
        { message: "AI Gateway request timed out.", error: "UPSTREAM_TIMEOUT" },
        { status: 504 },
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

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
