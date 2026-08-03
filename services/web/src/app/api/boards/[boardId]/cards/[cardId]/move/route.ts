import { NextRequest } from "next/server";
import { proxyToTicketIntelligence } from "../../../../../tiProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ boardId: string; cardId: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { boardId, cardId } = await ctx.params;
  const payload = await req.text();
  return proxyToTicketIntelligence(
    req,
    `/api/v1/boards/${encodeURIComponent(boardId)}/cards/${encodeURIComponent(cardId)}/move`,
    { method: "POST", body: payload },
  );
}
