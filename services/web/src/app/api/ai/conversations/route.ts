import { NextRequest } from "next/server";
import { proxyAi } from "@/lib/aiProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const qs = req.nextUrl.searchParams.toString();
  const path = `/api/v1/ai/conversations${qs ? `?${qs}` : ""}`;
  return proxyAi(req, path, { method: "GET" });
}

export async function POST(req: NextRequest) {
  const payload = await req.text();
  return proxyAi(req, "/api/v1/ai/conversations", {
    method: "POST",
    body: payload,
  });
}
