import { NextRequest } from "next/server";
import { proxyAi } from "@/lib/aiProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const payload = await req.text();
  return proxyAi(req, "/api/v1/ai/conversations/import", {
    method: "POST",
    body: payload,
  });
}
