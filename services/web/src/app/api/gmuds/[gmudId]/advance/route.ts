import { NextRequest } from "next/server";
import { proxyToTicketIntelligence } from "../../../tiProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ gmudId: string }> };

export async function POST(req: NextRequest, ctx: Ctx) {
  const { gmudId } = await ctx.params;
  return proxyToTicketIntelligence(
    req,
    `/api/v1/gmuds/${encodeURIComponent(gmudId)}/advance`,
    { method: "POST", body: "{}" },
  );
}
