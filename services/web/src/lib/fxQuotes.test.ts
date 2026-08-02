import { describe, expect, it, vi } from "vitest";
import {
  LAB_FX_QUOTES,
  fetchLiveFxQuotes,
  formatFxRate,
  parseAwesomeApiLast,
  rateStringToMinor,
} from "./fxQuotes";

describe("fxQuotes ADR-NX-018/030", () => {
  it("lab quotes use integer rate_minor and decimals", () => {
    expect(LAB_FX_QUOTES.length).toBeGreaterThan(0);
    for (const q of LAB_FX_QUOTES) {
      expect(Number.isInteger(q.rate_minor)).toBe(true);
      expect(Number.isInteger(q.decimals)).toBe(true);
      expect(q.rate_minor).toBeGreaterThan(0);
      expect(q.decimals).toBeGreaterThanOrEqual(0);
    }
  });

  it("formatFxRate is presentation-only and deterministic", () => {
    const q = LAB_FX_QUOTES[0]!;
    const formatted = formatFxRate(q, "en-US");
    expect(formatted.length).toBeGreaterThan(0);
    expect(Number.isInteger(q.rate_minor)).toBe(true);
  });

  it("rateStringToMinor avoids float (ADR-NX-001)", () => {
    expect(rateStringToMinor("5.4201", 4)).toBe(54201);
    expect(rateStringToMinor("5,42", 4)).toBe(54200);
    expect(rateStringToMinor("5", 4)).toBe(50000);
    expect(() => rateStringToMinor("abc", 4)).toThrow(/bad_rate/);
  });

  it("parseAwesomeApiLast maps USD/EUR", () => {
    const quotes = parseAwesomeApiLast({
      USDBRL: { bid: "5.4312", create_date: "2026-08-02 10:00:00" },
      EURBRL: { bid: "5.9001", create_date: "2026-08-02 10:00:00" },
    });
    expect(quotes).toHaveLength(2);
    expect(quotes[0]?.pair).toBe("USD/BRL");
    expect(quotes[0]?.rate_minor).toBe(54312);
    expect(quotes[1]?.rate_minor).toBe(59001);
  });

  it("fetchLiveFxQuotes fail-opens to lab when disabled", async () => {
    const fetchImpl = vi.fn();
    const payload = await fetchLiveFxQuotes({ enabled: false, fetchImpl });
    expect(payload.source).toBe("lab");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("fetchLiveFxQuotes uses live when enabled and OK", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(
        JSON.stringify({
          USDBRL: { bid: "5.1000", create_date: "2026-08-02 12:00:00" },
          EURBRL: { bid: "5.2000", create_date: "2026-08-02 12:00:00" },
        }),
        { status: 200 },
      ),
    );
    const payload = await fetchLiveFxQuotes({
      enabled: true,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(payload.source).toBe("live");
    expect(payload.quotes[0]?.rate_minor).toBe(51000);
    expect(fetchImpl).toHaveBeenCalled();
    const firstArg = fetchImpl.mock.calls.at(0)?.at(0);
    expect(String(firstArg)).toContain("economia.awesomeapi.com.br");
  });
});
