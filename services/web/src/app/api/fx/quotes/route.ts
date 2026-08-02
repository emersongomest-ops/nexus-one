import { NextResponse } from "next/server";
import { fetchLiveFxQuotes } from "@/lib/fxQuotes";

/** Public lab quotes — no auth; live fetch only from allowlisted host (ADR-NX-030). */
export async function GET() {
  const payload = await fetchLiveFxQuotes();
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "public, max-age=60",
    },
  });
}
