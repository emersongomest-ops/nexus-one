import { NextRequest, NextResponse } from "next/server";
import { buildTenantOverview } from "@/lib/analytics-catalog";
import { analyticsBase, newCorrelationId } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Product BFF: tenant-scoped catalog + optional live from Analytics satélite.
 */
export async function GET(req: NextRequest) {
  const period = Number(req.nextUrl.searchParams.get("period") ?? 30);
  const slug = req.headers.get("x-tenant-slug");
  const overview = buildTenantOverview(period, slug);

  let live: {
    open_tickets: number | null;
    has_subscription: boolean | null;
  } = { open_tickets: null, has_subscription: null };

  const auth = req.headers.get("authorization");
  const tenantId = req.headers.get("x-tenant-id");
  if (auth && tenantId) {
    try {
      const corr = req.headers.get("x-correlation-id") ?? newCorrelationId();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4_000);
      try {
        const res = await fetch(
          `${analyticsBase().replace(/\/$/, "")}/api/v1/analytics/overview?period=${period}`,
          {
            headers: {
              Accept: "application/json",
              Authorization: auth,
              "X-Tenant-Id": tenantId,
              ...(slug ? { "X-Tenant-Slug": slug } : {}),
              "X-Correlation-Id": corr,
            },
            cache: "no-store",
            signal: controller.signal,
          },
        );
        if (res.ok) {
          const body = (await res.json()) as {
            live?: {
              open_tickets: number | null;
              has_subscription: boolean | null;
            };
          };
          if (body.live) live = body.live;
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      /* live optional */
    }
  }

  return NextResponse.json(
    { ...overview, live },
    { headers: { "Cache-Control": "no-store" } },
  );
}
