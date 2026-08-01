import { NextRequest, NextResponse } from "next/server";
import { coreBase, newCorrelationId } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  if (!auth || !tenant) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }
  const platform = req.nextUrl.searchParams.get("scope") === "platform";
  const path = platform ? "/api/v1/directory/platform" : "/api/v1/directory";
  const res = await fetch(`${coreBase().replace(/\/$/, "")}${path}`, {
    headers: {
      Accept: "application/json",
      Authorization: auth,
      "X-Tenant-Id": tenant,
      "X-Correlation-Id":
        req.headers.get("x-correlation-id") ?? newCorrelationId(),
    },
    cache: "no-store",
  });
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
