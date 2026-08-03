import { NextRequest } from "next/server";
import { proxyToTicketIntelligence } from "../../tiProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ gmudId: string }> };

export async function GET(req: NextRequest, ctx: Ctx) {
  const { gmudId } = await ctx.params;
  return proxyToTicketIntelligence(
    req,
    `/api/v1/gmuds/${encodeURIComponent(gmudId)}`,
  );
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { gmudId } = await ctx.params;
  const payload = await req.text();
  return proxyToTicketIntelligence(
    req,
    `/api/v1/gmuds/${encodeURIComponent(gmudId)}`,
    { method: "PATCH", body: payload },
  );
}
