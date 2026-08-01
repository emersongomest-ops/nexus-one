import { NextRequest } from "next/server";
import { proxyAi } from "@/lib/aiProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  return proxyAi(req, `/api/v1/ai/conversations/${encodeURIComponent(id)}`, {
    method: "GET",
  });
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  const payload = await req.text();
  return proxyAi(req, `/api/v1/ai/conversations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: payload,
  });
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  return proxyAi(req, `/api/v1/ai/conversations/${encodeURIComponent(id)}`, {
    method: "DELETE",
    body: null,
  });
}
