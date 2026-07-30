import { NextRequest, NextResponse } from "next/server";
import { FALLBACK_BILLING_PLANS } from "@/lib/billing-catalog";
import { billingBase, newCorrelationId } from "@/lib/services";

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
  const role = req.headers.get("x-tenant-role");
  if (auth) headers.Authorization = auth;
  if (tenant) headers["X-Tenant-Id"] = tenant;
  if (role) headers["X-Tenant-Role"] = role;
  return headers;
}

function unwrapPlans(body: unknown): unknown[] {
  if (Array.isArray(body)) return body;
  if (body && typeof body === "object" && Array.isArray((body as { data?: unknown }).data)) {
    return (body as { data: unknown[] }).data;
  }
  return [];
}

/**
 * Product BFF: live plans from Billing, catalog fallback if empty/unreachable.
 */
export async function GET(req: NextRequest) {
  const base = billingBase().replace(/\/$/, "");
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4_000);
    try {
      const res = await fetch(`${base}/api/v1/billing/plans`, {
        headers: upstreamHeaders(req),
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.ok) {
        const parsed = unwrapPlans(await res.json());
        if (parsed.length > 0) {
          return NextResponse.json(
            { data: parsed, source: "live" },
            { headers: { "Cache-Control": "no-store" } },
          );
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    /* catalog fallback */
  }

  return NextResponse.json(
    { data: FALLBACK_BILLING_PLANS, source: "catalog" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
