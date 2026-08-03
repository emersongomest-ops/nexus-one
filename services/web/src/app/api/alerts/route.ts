import { NextRequest, NextResponse } from "next/server";
import { coreBase, newCorrelationId, notificationBase } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DirectoryPerson = {
  user_id: number;
  role?: string;
};

async function resolveActor(req: NextRequest): Promise<
  | {
      ok: true;
      tenantId: string;
      userId: string;
      role: string;
      auth: string;
      headers: Record<string, string>;
    }
  | { ok: false; status: number; body: string }
> {
  const auth = req.headers.get("authorization");
  const tenant = req.headers.get("x-tenant-id");
  const correlation = req.headers.get("x-correlation-id") ?? newCorrelationId();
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
  let role = "member";
  try {
    const me = JSON.parse(meText) as {
      user_id?: number | string;
      role?: string;
      membership_role?: string;
    };
    userId = String(me.user_id ?? "").trim();
    role = String(me.role ?? me.membership_role ?? "member").toLowerCase();
  } catch {
    return {
      ok: false,
      status: 502,
      body: JSON.stringify({ message: "Invalid /me payload.", error: "BAD_GATEWAY" }),
    };
  }
  return {
    ok: true,
    tenantId: tenant,
    userId,
    role,
    auth,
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

/** RN request: Alertas com título/texto/grupo — GET lista os enviados neste tenant. */
export async function GET(req: NextRequest) {
  const actor = await resolveActor(req);
  if (!actor.ok) {
    return new NextResponse(actor.body, {
      status: actor.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }
  const res = await fetch(`${notificationBase().replace(/\/$/, "")}/api/v1/alerts`, {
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
  if (!["owner", "admin", "agent"].includes(actor.role)) {
    return NextResponse.json(
      { message: "Only owner/admin/agent can send alerts.", error: "FORBIDDEN" },
      { status: 403 },
    );
  }

  let payload: {
    title?: string;
    body?: string;
    priority?: "low" | "normal" | "high" | "critical";
    /** grupo-alvo: everyone in the tenant, or a specific role */
    audience?: "tenant" | "role";
    role?: string;
    scheduled_at?: string | null;
  };
  try {
    payload = JSON.parse(await req.text()) as typeof payload;
  } catch {
    return NextResponse.json(
      { message: "Invalid JSON.", error: "VALIDATION_ERROR" },
      { status: 422 },
    );
  }

  const coreHeaders = {
    Accept: "application/json",
    Authorization: actor.auth,
    "X-Tenant-Id": actor.tenantId,
    "X-Correlation-Id": actor.headers["X-Correlation-Id"],
  };

  const dirRes = await fetch(`${coreBase().replace(/\/$/, "")}/api/v1/directory`, {
    headers: coreHeaders,
    cache: "no-store",
  });
  const dirRaw = await dirRes.text();
  if (!dirRes.ok) {
    return new NextResponse(dirRaw, {
      status: dirRes.status,
      headers: { "Content-Type": "application/json" },
    });
  }
  let directory: DirectoryPerson[] = [];
  try {
    directory = (JSON.parse(dirRaw) as { data?: DirectoryPerson[] }).data ?? [];
  } catch {
    return NextResponse.json(
      { message: "Invalid directory payload.", error: "BAD_GATEWAY" },
      { status: 502 },
    );
  }

  const audience = payload.audience ?? "tenant";
  const roleFilter = String(payload.role ?? "").toLowerCase();
  const recipients =
    audience === "role"
      ? directory
          .filter((p) => String(p.role ?? "").toLowerCase() === roleFilter)
          .map((p) => String(p.user_id))
      : directory.map((p) => String(p.user_id));

  if (recipients.length === 0) {
    return NextResponse.json(
      { message: "No recipients matched the selected group.", error: "EMPTY_AUDIENCE" },
      { status: 422 },
    );
  }

  const scheduledAt = payload.scheduled_at ? new Date(payload.scheduled_at).getTime() : null;

  const res = await fetch(`${notificationBase().replace(/\/$/, "")}/api/v1/alerts`, {
    method: "POST",
    headers: actor.headers,
    body: JSON.stringify({
      title: payload.title,
      body: payload.body,
      priority: payload.priority ?? "normal",
      recipient_user_ids: recipients,
      scheduled_at: scheduledAt && !Number.isNaN(scheduledAt) ? scheduledAt : null,
    }),
    cache: "no-store",
  });
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
