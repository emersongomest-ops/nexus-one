import { NextRequest } from "next/server";
import { proxyToTicketIntelligence } from "../../tiProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ boardId: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { boardId } = await ctx.params;
  return proxyToTicketIntelligence(
    req,
    `/api/v1/boards/${encodeURIComponent(boardId)}`,
  );
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { boardId } = await ctx.params;
  const payload = await req.text();
  return proxyToTicketIntelligence(
    req,
    `/api/v1/boards/${encodeURIComponent(boardId)}`,
    { method: "PATCH", body: payload },
  );
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { boardId } = await ctx.params;
  return proxyToTicketIntelligence(
    req,
    `/api/v1/boards/${encodeURIComponent(boardId)}`,
    { method: "DELETE", body: null },
  );
}
