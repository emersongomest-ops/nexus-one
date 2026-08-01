import { NextRequest, NextResponse } from "next/server";
import { coreBase, newCorrelationId, notificationBase } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function actorHeaders(req: NextRequest) {
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  const correlation =
    req.headers.get("x-correlation-id") ?? newCorrelationId();
  if (!auth || !tenant) return null;
  const meRes = await fetch(`${coreBase().replace(/\/$/, "")}/api/v1/me`, {
    headers: {
      Accept: "application/json",
      Authorization: auth,
      "X-Tenant-Id": tenant,
      "X-Correlation-Id": correlation,
    },
    cache: "no-store",
  });
  if (!meRes.ok) return null;
  const me = (await meRes.json()) as { user_id?: number | string };
  const userId = String(me.user_id ?? "").trim();
  if (!userId) return null;
  return {
    Accept: "application/json",
    Authorization: auth,
    "X-Tenant-Id": tenant,
    "X-User-Id": userId,
    "X-Correlation-Id": correlation,
    "Content-Type": "application/json",
  };
}

export async function GET(req: NextRequest) {
  const headers = await actorHeaders(req);
  if (!headers) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }
  const userIds = req.nextUrl.searchParams.get("user_ids") ?? "";
  const url = new URL(`${notificationBase().replace(/\/$/, "")}/api/v1/presence`);
  if (userIds) url.searchParams.set("user_ids", userIds);
  const res = await fetch(url, { headers, cache: "no-store" });
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  const headers = await actorHeaders(req);
  if (!headers) {
    return NextResponse.json({ message: "Unauthorized." }, { status: 401 });
  }
  const payload = await req.text();
  const res = await fetch(
    `${notificationBase().replace(/\/$/, "")}/api/v1/presence/heartbeat`,
    { method: "POST", headers, body: payload, cache: "no-store" },
  );
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
