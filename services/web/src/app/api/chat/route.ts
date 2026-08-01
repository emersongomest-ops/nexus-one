import { NextRequest, NextResponse } from "next/server";
import { coreBase, newCorrelationId, notificationBase } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function resolveActor(req: NextRequest): Promise<
  | { ok: true; tenantId: string; userId: string; headers: Record<string, string> }
  | { ok: false; status: number; body: string }
> {
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  const correlation =
    req.headers.get("x-correlation-id") ?? newCorrelationId();
  if (!auth || !tenant) {
    return {
      ok: false,
      status: 401,
      body: JSON.stringify({
        message: "Authorization and X-Tenant-Id required.",
        error: "UNAUTHORIZED",
      }),
    };
  }
  const meRes = await fetch(`${coreBase().replace(/\/$/, "")}/api/v1/me`, {
    headers: {
      Accept: "application/json",
      Authorization: auth,
      "X-Tenant-Id": tenant,
      "X-Correlation-Id": correlation,
    },
    cache: "no-store",
  });
  const meText = await meRes.text();
  if (!meRes.ok) {
    return { ok: false, status: meRes.status, body: meText };
  }
  let userId = "";
  try {
    const me = JSON.parse(meText) as { user_id?: number | string };
    userId = String(me.user_id ?? "").trim();
  } catch {
    return {
      ok: false,
      status: 502,
      body: JSON.stringify({ message: "Invalid /me payload.", error: "BAD_GATEWAY" }),
    };
  }
  if (!userId) {
    return {
      ok: false,
      status: 502,
      body: JSON.stringify({ message: "Missing user_id from /me.", error: "BAD_GATEWAY" }),
    };
  }
  return {
    ok: true,
    tenantId: tenant,
    userId,
    headers: {
      Accept: "application/json",
      Authorization: auth,
      "X-Tenant-Id": tenant,
      "X-User-Id": userId,
      "X-Correlation-Id": correlation,
      "Content-Type": "application/json",
    },
  };
}

export async function GET(req: NextRequest) {
  const actor = await resolveActor(req);
  if (!actor.ok) {
    return new NextResponse(actor.body, {
      status: actor.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  const peer = req.nextUrl.searchParams.get("peer_user_id") ?? "";
  const url = new URL(`${notificationBase().replace(/\/$/, "")}/api/v1/chat/messages`);
  url.searchParams.set("peer_user_id", peer);
  const res = await fetch(url, {
    headers: actor.headers,
    cache: "no-store",
  });
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

export async function POST(req: NextRequest) {
  const actor = await resolveActor(req);
  if (!actor.ok) {
    return new NextResponse(actor.body, {
      status: actor.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  const payload = await req.text();
  const res = await fetch(
    `${notificationBase().replace(/\/$/, "")}/api/v1/chat/messages`,
    {
      method: "POST",
      headers: actor.headers,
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
