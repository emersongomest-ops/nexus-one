import { NextRequest, NextResponse } from "next/server";
import { newCorrelationId, notificationBase } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ receiptId: string }> },
) {
  const { receiptId } = await params;
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  const correlationId = req.headers.get("x-correlation-id") ?? newCorrelationId();
  if (!auth || !tenant) {
    return NextResponse.json(
      { message: "Authorization and X-Tenant-Id required.", error: "UNAUTHORIZED" },
      { status: 401 },
    );
  }
  const res = await fetch(
    `${notificationBase().replace(/\/$/, "")}/api/v1/alerts/${encodeURIComponent(receiptId)}/acknowledge`,
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: auth,
        "X-Tenant-Id": tenant,
        "X-Correlation-Id": correlationId,
      },
      cache: "no-store",
    },
  );
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
