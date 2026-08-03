import { NextRequest } from "next/server";
import { proxyToTicketIntelligence } from "../../../tiProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ gmudId: string }> };

async function action(req: NextRequest, ctx: Ctx, actionName: string) {
  const { gmudId } = await ctx.params;
  return proxyToTicketIntelligence(
    req,
    `/api/v1/gmuds/${encodeURIComponent(gmudId)}/${actionName}`,
    { method: "POST", body: "{}" },
  );
}

export async function POST(req: NextRequest, ctx: Ctx) {
  return action(req, ctx, "approve");
}
