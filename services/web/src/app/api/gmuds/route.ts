import { NextRequest } from "next/server";
import { proxyToTicketIntelligence } from "../tiProxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return proxyToTicketIntelligence(req, "/api/v1/gmuds");
}

export async function POST(req: NextRequest) {
  const payload = await req.text();
  return proxyToTicketIntelligence(req, "/api/v1/gmuds", {
    method: "POST",
    body: payload,
  });
}
