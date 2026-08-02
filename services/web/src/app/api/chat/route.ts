import { NextRequest, NextResponse } from "next/server";
import { coreBase, newCorrelationId, notificationBase } from "@/lib/services";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DirectoryPerson = {
  user_id: number;
  email?: string | null;
  name?: string | null;
  role?: string;
  tenant_id?: string;
  tenant_name?: string | null;
  status?: string;
  tags?: string[];
  attrs?: {
    platform_super?: boolean;
    diagnostics?: boolean;
  };
};

const CHAT_TAG_ALLOWLIST = new Set([
  "support",
  "billing",
  "ops",
  "vip",
  "engineering",
]);

async function resolveActor(req: NextRequest): Promise<
  | { ok: true; tenantId: string; userId: string; role: string; headers: Record<string, string>; auth: string }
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

async function fetchJson<T>(
  url: string,
  headers: Record<string, string>,
): Promise<{ ok: boolean; status: number; data: T | null; raw: string }> {
  const res = await fetch(url, { headers, cache: "no-store" });
  const raw = await res.text();
  try {
    return { ok: res.ok, status: res.status, data: JSON.parse(raw) as T, raw };
  } catch {
    return { ok: res.ok, status: res.status, data: null, raw };
  }
}

function isSuper(role: string): boolean {
  return role === "owner" || role === "admin";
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

  let payload: {
    body?: string;
    to_user_id?: string | number;
    audience?: "direct" | "tenant" | "role" | "tag" | "system";
    role?: string;
    tag?: string;
  };
  try {
    payload = JSON.parse(await req.text()) as typeof payload;
  } catch {
    return NextResponse.json(
      { message: "Invalid JSON.", error: "VALIDATION_ERROR" },
      { status: 422 },
    );
  }

  const audience = payload.audience ?? "direct";
  const superUser = isSuper(actor.role);

  if (
    (audience === "system" || audience === "role" || audience === "tag") &&
    !superUser
  ) {
    return NextResponse.json(
      {
        message: "Only owner/admin may broadcast by role, tag, or system-wide.",
        error: "FORBIDDEN_AUDIENCE",
      },
      { status: 403 },
    );
  }

  const coreHeaders = {
    Accept: "application/json",
    Authorization: actor.auth,
    "X-Tenant-Id": actor.tenantId,
    "X-Correlation-Id": actor.headers["X-Correlation-Id"],
  };

  let recipients: string[] = [];

  if (audience === "direct") {
    if (payload.to_user_id == null) {
      return NextResponse.json(
        { message: "to_user_id required for direct chat.", error: "VALIDATION_ERROR" },
        { status: 422 },
      );
    }
    recipients = [String(payload.to_user_id)];
  } else if (audience === "tenant") {
    const dir = await fetchJson<{ data?: DirectoryPerson[] }>(
      `${coreBase().replace(/\/$/, "")}/api/v1/directory`,
      coreHeaders,
    );
    if (!dir.ok || !dir.data?.data) {
      return new NextResponse(dir.raw, {
        status: dir.status || 502,
        headers: { "Content-Type": "application/json" },
      });
    }
    recipients = dir.data.data
      .map((p) => String(p.user_id))
      .filter((id) => id !== actor.userId);
  } else if (audience === "role") {
    const roleFilter = payload.role ?? "member";
    let dir = await fetchJson<{ data?: DirectoryPerson[] }>(
      `${coreBase().replace(/\/$/, "")}/api/v1/directory/platform`,
      coreHeaders,
    );
    if (!dir.ok) {
      dir = await fetchJson<{ data?: DirectoryPerson[] }>(
        `${coreBase().replace(/\/$/, "")}/api/v1/directory`,
        coreHeaders,
      );
    }
    if (!dir.ok || !dir.data?.data) {
      return new NextResponse(dir.raw, {
        status: dir.status || 502,
        headers: { "Content-Type": "application/json" },
      });
    }
    recipients = [
      ...new Set(
        dir.data.data
          .filter((p) => String(p.role).toLowerCase() === roleFilter)
          .map((p) => String(p.user_id))
          .filter((id) => id !== actor.userId),
      ),
    ];
  } else if (audience === "tag") {
    const tag = String(payload.tag ?? "")
      .trim()
      .toLowerCase();
    if (!CHAT_TAG_ALLOWLIST.has(tag)) {
      return NextResponse.json(
        {
          message: "tag must be an allowlisted chat tag.",
          error: "VALIDATION_ERROR",
        },
        { status: 422 },
      );
    }
    const dir = await fetchJson<{ data?: DirectoryPerson[] }>(
      `${coreBase().replace(/\/$/, "")}/api/v1/directory`,
      coreHeaders,
    );
    if (!dir.ok || !dir.data?.data) {
      return new NextResponse(dir.raw, {
        status: dir.status || 502,
        headers: { "Content-Type": "application/json" },
      });
    }
    recipients = [
      ...new Set(
        dir.data.data
          .filter((p) => (p.tags ?? []).map((t) => t.toLowerCase()).includes(tag))
          .map((p) => String(p.user_id))
          .filter((id) => id !== actor.userId),
      ),
    ];
  } else if (audience === "system") {
    const dir = await fetchJson<{ data?: DirectoryPerson[] }>(
      `${coreBase().replace(/\/$/, "")}/api/v1/directory/platform`,
      coreHeaders,
    );
    if (!dir.ok || !dir.data?.data) {
      return new NextResponse(dir.raw, {
        status: dir.status || 502,
        headers: { "Content-Type": "application/json" },
      });
    }
    recipients = [
      ...new Set(
        dir.data.data
          .map((p) => String(p.user_id))
          .filter((id) => id !== actor.userId),
      ),
    ];
  }

  const upstream = {
    body: payload.body,
    audience,
    role: payload.role,
    tag: payload.tag,
    to_user_id: payload.to_user_id,
    recipient_user_ids: recipients,
  };

  const res = await fetch(
    `${notificationBase().replace(/\/$/, "")}/api/v1/chat/messages`,
    {
      method: "POST",
      headers: actor.headers,
      body: JSON.stringify(upstream),
      cache: "no-store",
    },
  );
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
